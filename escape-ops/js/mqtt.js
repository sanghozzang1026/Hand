/* ESCAPE OPS — 최소 MQTT 3.1.1 over WebSocket 클라이언트 (QoS0 전용, 의존성 없음) */
(function (global) {
  'use strict';

  const TE = new TextEncoder();
  const TD = new TextDecoder();

  function varint(n) {
    const out = [];
    do {
      let b = n & 0x7f;
      n >>>= 7;
      if (n > 0) b |= 0x80;
      out.push(b);
    } while (n > 0);
    return out;
  }

  function u16(n) { return [(n >> 8) & 0xff, n & 0xff]; }

  function strBytes(s) {
    const b = TE.encode(s);
    return u16(b.length).concat(Array.from(b));
  }

  function packet(type, body) {
    const head = varint(body.length);
    const out = new Uint8Array(1 + head.length + body.length);
    out[0] = type;
    out.set(head, 1);
    out.set(body, 1 + head.length);
    return out;
  }

  function MqttWS(url, opts) {
    opts = opts || {};
    this.url = url;
    this.clientId = opts.clientId || ('eo' + Math.random().toString(36).slice(2, 10));
    this.keepalive = opts.keepalive || 45;
    this.ws = null;
    this.buf = new Uint8Array(0);
    this.subs = new Map();
    this.connected = false;
    this.closedByUser = false;
    this.attempt = 0;
    this.msgHandler = null;
    this.statusHandler = null;
    this.upHandler = null;
    this.pingTimer = null;
    this.retryTimer = null;
    this.packetId = 1;
  }

  MqttWS.prototype.onMessage = function (fn) { this.msgHandler = fn; return this; };
  MqttWS.prototype.onStatus = function (fn) { this.statusHandler = fn; return this; };
  MqttWS.prototype.onUp = function (fn) { this.upHandler = fn; return this; };

  MqttWS.prototype._status = function (state, info) {
    if (this.statusHandler) this.statusHandler(state, info || '');
  };

  MqttWS.prototype.connect = function () {
    this.closedByUser = false;
    this._status('connecting', this.url);
    let ws;
    try {
      ws = new WebSocket(this.url, ['mqtt']);
    } catch (e) {
      this._status('error', String(e && e.message || e));
      this._retry();
      return;
    }
    try { ws.binaryType = 'arraybuffer'; } catch (e) { /* 무시 */ }

    ws.onopen = () => {
      this._sendConnect();
      const ka = Math.max(15, Math.floor(this.keepalive * 0.6)) * 1000;
      this.pingTimer = setInterval(() => this._send(new Uint8Array([0xc0, 0x00])), ka);
    };
    ws.onmessage = (ev) => {
      const data = ev.data;
      if (typeof data === 'string') return; // MQTT는 바이너리만 사용
      this._incoming(new Uint8Array(data));
    };
    ws.onclose = (ev) => {
      this._teardown();
      this._status('closed', String(ev && ev.code));
      if (!this.closedByUser) this._retry();
    };
    ws.onerror = () => { this._status('error', 'socket'); };
    this.ws = ws;
  };

  MqttWS.prototype._retry = function () {
    if (this.closedByUser) return;
    clearTimeout(this.retryTimer);
    this.attempt++;
    const wait = Math.min(12000, 700 * Math.pow(1.6, Math.min(this.attempt, 6)));
    this.retryTimer = setTimeout(() => { this.connect(); }, wait);
  };

  MqttWS.prototype._teardown = function () {
    this.connected = false;
    clearInterval(this.pingTimer);
    this.pingTimer = null;
    if (this.ws) {
      this.ws.onopen = this.ws.onmessage = this.ws.onclose = this.ws.onerror = null;
      this.ws = null;
    }
    this.buf = new Uint8Array(0);
  };

  MqttWS.prototype._send = function (bytes) {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return false;
    try { ws.send(bytes); return true; } catch (e) { return false; }
  };

  MqttWS.prototype._sendConnect = function () {
    if (!this.ws) return;
    const body = []
      .concat(strBytes('MQTT'))          // 프로토콜 이름
      .concat([0x04])                    // 레벨 4 (3.1.1)
      .concat([0x02])                    // clean session
      .concat(u16(this.keepalive))       // keepalive
      .concat(strBytes(this.clientId));
    this._send(packet(0x10, body));
  };

  MqttWS.prototype.subscribe = function (topic, qos) {
    this.subs.set(topic, qos || 0);
    if (this.connected) this._sendSubscribe(topic, qos || 0);
  };

  MqttWS.prototype._sendSubscribe = function (topic, qos) {
    const id = this.packetId = (this.packetId % 65535) + 1;
    const body = u16(id).concat(strBytes(topic)).concat([qos || 0]);
    this._send(packet(0x82, body));
  };

  MqttWS.prototype.publish = function (topic, payload) {
    if (typeof payload !== 'string') payload = JSON.stringify(payload);
    const body = strBytes(topic).concat(Array.from(TE.encode(payload)));
    return this._send(packet(0x30, body));
  };

  MqttWS.prototype.close = function () {
    this.closedByUser = true;
    clearTimeout(this.retryTimer);
    if (this.ws && this.ws.readyState === 1) {
      try { this._send(new Uint8Array([0xe0, 0x00])); } catch (e) { /* 무시 */ }
    }
    if (this.ws) { try { this.ws.close(); } catch (e) { /* 무시 */ } }
    this._teardown();
  };

  MqttWS.prototype._incoming = function (chunk) {
    if (!chunk.length) return;
    const merged = new Uint8Array(this.buf.length + chunk.length);
    merged.set(this.buf, 0);
    merged.set(chunk, this.buf.length);
    this.buf = merged;

    let off = 0;
    while (this.buf.length - off >= 2) {
      const type = this.buf[off];
      let mult = 1, len = 0, i = off + 1, complete = false, used = 0;
      while (i < this.buf.length) {
        const b = this.buf[i++];
        used++;
        len += (b & 0x7f) * mult;
        mult *= 128;
        if ((b & 0x80) === 0) { complete = true; break; }
        if (used >= 4) break;
      }
      if (!complete) break;
      const bodyStart = i;
      const end = bodyStart + len;
      if (this.buf.length < end) break;
      const body = this.buf.subarray(bodyStart, end);
      off = end;
      this._dispatch(type, body);
    }
    if (off > 0) this.buf = this.buf.slice(off);
  };

  MqttWS.prototype._dispatch = function (type, body) {
    const kind = type >> 4;
    if (kind === 2) { // CONNACK
      const rc = body.length > 1 ? body[1] : 0;
      if (rc === 0) {
        this.connected = true;
        this.attempt = 0;
        this._status('online', this.url);
        this.subs.forEach((qos, topic) => this._sendSubscribe(topic, qos));
        if (this.upHandler) this.upHandler();
      } else {
        this._status('refused', 'rc=' + rc);
        try { this.ws.close(); } catch (e) { /* 무시 */ }
      }
    } else if (kind === 3) { // PUBLISH
      let p = 0;
      const tl = (body[p] << 8) | body[p + 1];
      p += 2;
      const topic = TD.decode(body.subarray(p, p + tl));
      p += tl;
      const qos = (type >> 1) & 0x03;
      if (qos > 0) p += 2;
      const payload = TD.decode(body.subarray(p));
      if (this.msgHandler) this.msgHandler(topic, payload);
    } else if (kind === 4) { // PUBACK
      // QoS0만 사용하므로 도달 시 무시
    } else if (kind === 9) { // SUBACK
      // 실패 코드 확인은 생략
    }
  };

  global.EO = global.EO || {};
  global.EO.MqttWS = MqttWS;
})(window);
