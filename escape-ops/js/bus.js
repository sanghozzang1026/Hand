/* ESCAPE OPS — 룸 버스: 공개 MQTT 브로커를 통한 실시간 상태/시그널링 채널 */
(function (global) {
  'use strict';

  const DEFAULTS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  function Bus() {
    this.room = '';
    this.role = '';
    this.clientId = '';
    this.base = '';
    this.client = null;
    this.connected = false;
    this.brokers = DEFAULTS.slice();
    this.brokerIndex = 0;
    this.handlers = { s: [], p: [], sig: [], snap: [], stf: [], status: [], up: [] };
    this.presenceTimer = null;
    this.failover = 0;
    this.started = false;
    this.wantStaff = false;   // 카메라 폰이 무전 서랍을 열면 true
  }

  Bus.prototype.on = function (kind, fn) {
    if (!this.handlers[kind]) this.handlers[kind] = [];
    this.handlers[kind].push(fn);
    return this;
  };

  Bus.prototype.emit = function (kind, a, b) {
    (this.handlers[kind] || []).forEach((fn) => {
      try { fn(a, b); } catch (e) { console.error('[escape-ops] handler', kind, e); }
    });
  };

  Bus.prototype.start = function (opts) {
    if (this.started) this.stop();
    opts = opts || {};
    this.room = EO.normalizeRoom(opts.room);
    this.role = opts.role || 'control';
    this.clientId = (opts.prefix || 'eo') + '-' + Math.random().toString(36).slice(2, 9);
    this.base = 'escapeops/v2/' + this.room + '/';

    // ?broker= 로 브로커를 직접 지정할 수 있다 (테스트/사내 브로커용)
    const q = new URLSearchParams(location.search);
    const custom = q.get('broker');
    if (custom) this.brokers = [custom];
    else if (opts.brokers && opts.brokers.length) this.brokers = opts.brokers.slice();

    const url = this.brokers[this.brokerIndex];
    this.client = new EO.MqttWS(url, { clientId: this.clientId, keepalive: 45 });

    this.client.onStatus((state, info) => {
      const wasOnline = this.connected;
      this.connected = state === 'online';
      if (!this.connected && wasOnline) this.emit('status', 'offline', info);
      else if (this.connected) this.emit('status', 'online', info);
      else this.emit('status', 'connecting', info);

      if (state === 'closed' || state === 'error' || state === 'refused') {
        this.failover++;
        if (this.failover >= 3 && this.brokers.length > 1) {
          this.failover = 0;
          this.brokerIndex = (this.brokerIndex + 1) % this.brokers.length;
          const next = this.brokers[this.brokerIndex];
          this.emit('status', 'failover', next);
        }
      }
    });

    this.client.onUp(() => {
      this.failover = 0;
      this.client.subscribe(this.base + 's', 0);
      this.client.subscribe(this.base + 'p/#', 0);
      this.client.subscribe(this.base + 'sig/#', 0);
      this.client.subscribe(this.base + 'snap', 0);
      // 스태프 무전은 관제실·스태프만 듣는다 (폰/TV 스피커로 새지 않게 분리)
      if (this.role === 'control' || this.role === 'staff' || this.role === 'comm' || this.wantStaff) this.client.subscribe(this.base + 'stf', 0);
      this.announce();
      this.emit('up');
    });

    this.client.onMessage((topic, payload) => this._route(topic, payload));
    this.client.connect();

    clearInterval(this.presenceTimer);
    this.presenceTimer = setInterval(() => this.announce(), 4000);
    this.started = true;

    window.addEventListener('beforeunload', () => this.stop());
    window.addEventListener('pagehide', () => this.stop());
  };

  Bus.prototype._route = function (topic, payload) {
    if (topic.indexOf(this.base) !== 0) return;
    let msg;
    try { msg = JSON.parse(payload); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    // 브로커가 자기 발행을 되돌려 주므로 자기 메시지는 버린다
    if (msg.cid && msg.cid === this.clientId) return;

    const rest = topic.slice(this.base.length);
    if (rest === 's') this.emit('s', msg);
    else if (rest === 'snap') this.emit('snap', msg);
    else if (rest === 'stf') this.emit('stf', msg);
    else if (rest.indexOf('p/') === 0) this.emit('p', msg, rest.slice(2));
    else if (rest.indexOf('sig/') === 0) this.emit('sig', msg, rest.slice(4));
  };

  Bus.prototype.pub = function (suffix, obj) {
    if (!this.client || !this.connected) return false;
    const body = Object.assign({}, obj, { cid: this.clientId, ts: Date.now() });
    return this.client.publish(this.base + suffix, JSON.stringify(body));
  };

  // 카메라 폰이 💬 무전 서랍을 열 때만 스태프 무전 채널에 합류한다
  Bus.prototype.joinStaff = function () {
    this.wantStaff = true;
    if (this.client) this.client.subscribe(this.base + 'stf', 0);
    return true;
  };

  Bus.prototype.announce = function () {
    if (!this.connected) return;
    const body = Object.assign({ role: this.role, v: 2 }, this.payload || {});
    const ok = this.pub('p/' + this.clientId, body);
    return ok;
  };

  Bus.prototype.status = function () {
    if (!this.client) return 'idle';
    return this.connected ? 'online' : 'connecting';
  };

  Bus.prototype.brokerUrl = function () { return this.brokers[this.brokerIndex]; };

  Bus.prototype.stop = function () {
    clearInterval(this.presenceTimer);
    if (this.client) { try { this.client.close(); } catch (e) { /* 무시 */ } }
    this.client = null;
    this.connected = false;
    this.started = false;
  };

  global.EO = global.EO || {};
  global.EO.Bus = new Bus();
})(window);
