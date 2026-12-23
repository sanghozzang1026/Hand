/* 1-9반 방탈출 · 공포 소품 30선 — 30개 고유 SVG 도면 */
(function () {
  const C = '#ece4d3', CM = '#c3baa6', DIM = '#8b8679', R = '#c93636', R2 = '#e85a50',
        Y = '#d9b45a', B = '#8fb3c2', G = '#8fb394', D = '#363a42', BG = '#15161a';

  function wrap(label, inner) {
    return '<svg class="diagram" viewBox="0 0 320 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + label + '" preserveAspectRatio="xMidYMid meet">'
      + '<rect width="320" height="220" fill="' + BG + '"/>'
      + '<g fill="none" stroke="#2e3138" stroke-width="1.5" stroke-linecap="round"><path d="M10 20V10H20M300 10H310V20M10 200V210H20M300 210H310V200"/></g>'
      + inner + '</svg>';
  }
  const S = ' stroke-linejoin="round" stroke-linecap="round"';
  const stem = '#2c2f35';

  const ART = {};

  /* 01 검정 봉투 공중 귀신 */
  ART[1] = `
    <path d="M18 24H302" stroke="${CM}" stroke-width="2"/>
    <g stroke="${DIM}" stroke-width="1.2" opacity=".6"><path d="M30 24l-6 -8M52 24l-6 -8M74 24l-6 -8M96 24l-6 -8M118 24l-6 -8M140 24l-6 -8M162 24l-6 -8M184 24l-6 -8M206 24l-6 -8M228 24l-6 -8M250 24l-6 -8M272 24l-6 -8"/></g>
    <path d="M160 24V64" stroke="${C}" stroke-width="1.4" stroke-dasharray="2 4" opacity=".85"/>
    <path d="M150 66 Q160 56 170 66 L166 78 H154 Z" fill="${D}" stroke="${CM}" stroke-width="1.8"/>
    <path d="M154 76 C138 84 132 106 126 128 C118 150 108 164 100 180 L113 170 L117 188 L129 171 L135 190 L146 172 L153 191 L161 173 L170 191 L177 172 L186 188 L192 170 L204 184 L211 166 C204 148 193 128 185 110 C180 98 174 86 166 76 Z" fill="${D}" stroke="${CM}" stroke-width="2.2"${S}/>
    <circle cx="160" cy="114" r="21" fill="${C}"/>
    <g stroke="${DIM}" stroke-width="1.2" opacity=".85"><path d="M147 106h26M146 112h27M148 118h23M150 124h20"/></g>
    <path d="M149 107l22 18M171 107l-21 18" stroke="${DIM}" stroke-width="1" opacity=".5"/>
    <g stroke="${BG}" stroke-width="2.4" opacity=".95"><path d="M124 140l-8 28M141 150l-5 32M160 152v34M178 150l8 31M196 138l11 30"/></g>
    <path d="M234 108 q9 14 0 28M246 100 q13 20 0 44" stroke="${CM}" stroke-width="1.3" fill="none" opacity=".5"/>
    <path d="M22 206H298" stroke="${stem}" stroke-width="1.5"/>`;

  /* 02 흰 비닐 둥둥 귀신 */
  ART[2] = `
    <path d="M40 184H282 M56 184V208 M266 184V208" stroke="${CM}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <g transform="translate(58 160)">
      <rect x="-14" y="10" width="28" height="8" rx="3" fill="${D}" stroke="${CM}" stroke-width="1.5"/>
      <circle cx="0" cy="0" r="25" fill="none" stroke="${CM}" stroke-width="1.8"/>
      <g fill="${DIM}" opacity=".75"><path d="M0 0 C-8 -17 12 -19 0 0Z"/><path d="M0 0 C17 -7 19 12 0 0Z"/><path d="M0 0 C-7 17 -19 2 0 0Z"/></g>
      <circle cx="0" cy="0" r="3" fill="${C}"/>
    </g>
    <path d="M90 138 q14 6 24 1 M92 152 q16 6 28 1 M94 166 q14 5 22 1" stroke="${B}" stroke-width="1.4" stroke-dasharray="3 4" fill="none" opacity=".8"/>
    <path d="M146 122h28l4 14v30a6 6 0 0 1 -6 6h-24a6 6 0 0 1 -6 -6v-30z" fill="#22262c" stroke="${CM}" stroke-width="1.8"/>
    <path d="M152 122v-14h16v14" fill="none" stroke="${CM}" stroke-width="1.8"/>
    <path d="M160 46 C136 46 120 62 118 86 C116 108 126 128 138 138 L146 128 L153 142 L160 130 L168 142 L175 128 L183 138 C196 126 204 108 202 86 C200 62 184 46 160 46 Z" fill="${C}" stroke="#ffffff" stroke-width="1.2"${S}/>
    <path d="M142 118 q18 9 36 0" stroke="${Y}" stroke-width="3.2" fill="none"/>
    <ellipse cx="147" cy="82" rx="4.2" ry="5.8" fill="#111214"/><ellipse cx="173" cy="82" rx="4.2" ry="5.8" fill="#111214"/>
    <path d="M156 100 q4 4 8 0" stroke="#111214" stroke-width="2" fill="none" opacity=".5"/>
    <path d="M110 68 q-6 8 0 18 M210 68 q6 8 0 18" stroke="${CM}" stroke-width="1.3" fill="none" opacity=".5"/>
    <text x="20" y="206" text-anchor="start" font-size="9" fill="${CM}">약풍</text>`;

  /* 03 머리 없는 사람 */
  ART[3] = `
    <path d="M22 206H298" stroke="${stem}" stroke-width="1.5"/>
    <g fill="none" stroke="${CM}" stroke-width="2.4" stroke-linecap="round">
      <path d="M236 152H292"/><path d="M286 152V88"/><path d="M236 152V204"/><path d="M280 152V204"/><path d="M268 88H286"/>
    </g>
    <path d="M160 40 a8 8 0 1 1 9 7" fill="none" stroke="${CM}" stroke-width="2.2"/>
    <path d="M160 48 L114 80 M160 48 L206 80" stroke="${C}" stroke-width="2.2" fill="none"/>
    <path d="M112 100 C106 124 104 148 108 168 L136 162 L134 176 L186 176 L184 162 L212 168 C216 148 214 124 208 100 L196 82 L124 82 Z" fill="${D}" stroke="${CM}" stroke-width="2.2"${S}/>
    <path d="M124 82 L102 104 L106 146 L128 136" fill="${D}" stroke="${CM}" stroke-width="2.2"${S}/>
    <path d="M196 82 L218 104 L214 146 L192 136" fill="${D}" stroke="${CM}" stroke-width="2.2"${S}/>
    <ellipse cx="160" cy="84" rx="25" ry="10" fill="${BG}" stroke="${CM}" stroke-width="2"/>
    <path d="M148 80l24 8M172 80l-24 8" stroke="${R}" stroke-width="2" opacity=".9"/>
    <path d="M136 170 l5 11 l6 -9 l6 10 l6 -10 l6 9 l6 -10 l6 11 l5 -11" stroke="${C}" stroke-width="2.4" fill="none"/>
    <path d="M160 60V74" stroke="${R}" stroke-width="1.6" stroke-dasharray="2 3" fill="none"/>
    <text x="160" y="30" text-anchor="middle" font-size="9" fill="${CM}" letter-spacing="1">목 없음</text>`;

  /* 04 구석에 쭈그린 귀신 */
  ART[4] = `
    <path d="M198 24V202" stroke="${CM}" stroke-width="2.2"/>
    <path d="M198 24L302 40V202H198Z" fill="#0b0c0e" opacity=".72"/>
    <path d="M18 204H302" stroke="${stem}" stroke-width="1.5"/>
    <path d="M18 56 L156 92 V154 L18 192 Z" fill="${Y}" opacity=".05"/>
    <ellipse cx="158" cy="198" rx="58" ry="7" fill="#000" opacity=".4"/>
    <g fill="none" stroke="${CM}" stroke-width="2.2" stroke-linecap="round">
      <path d="M198 154H124"/><path d="M190 154V58"/><path d="M128 154V192"/><path d="M186 154V192"/>
    </g>
    <path d="M196 96 C172 104 156 124 152 150 C150 166 152 182 158 190 L198 190 Z" fill="${C}" stroke="${CM}" stroke-width="2"${S}/>
    <path d="M162 118 C158 138 158 158 164 176 M180 112 C176 134 178 158 184 178" stroke="#b3aa96" stroke-width="1.4" fill="none"/>
    <path d="M198 92 C166 90 134 102 120 128 C114 140 112 152 118 162 C126 152 136 144 150 140 C166 136 184 140 198 148 Z" fill="#3b4049" stroke="${CM}" stroke-width="2.2"${S}/>
    <path d="M186 102 C164 102 142 112 128 132 M190 122 C172 122 156 130 144 142" stroke="#5d636e" stroke-width="1.6" fill="none"/>
    <ellipse cx="146" cy="100" rx="21" ry="19" fill="#2f323a" stroke="${CM}" stroke-width="2"/>
    <g stroke="#0f1013" stroke-width="3.2" fill="none" stroke-linecap="round">
      <path d="M132 110 C124 130 122 150 114 166"/><path d="M139 116 C136 138 136 158 132 176"/>
      <path d="M146 120 C146 142 148 162 146 180"/><path d="M153 118 C156 138 158 158 160 172"/>
      <path d="M160 112 C168 128 172 144 178 156"/><path d="M129 104 C120 116 114 128 106 136"/>
    </g>
    <circle cx="140" cy="101" r="2.2" fill="${C}"/><circle cx="154" cy="101" r="2.2" fill="${C}"/>
    <text x="250" y="192" text-anchor="middle" font-size="10" fill="${CM}" letter-spacing="2">사각지대</text>`;

  /* 05 창문/문틈 ‘삐져나온 손’ */
  ART[5] = `
    <path d="M18 28H302" stroke="${stem}" stroke-width="1.5"/>
    <rect x="168" y="30" width="132" height="176" fill="#1c1f24" stroke="${CM}" stroke-width="2.2"/>
    <rect x="178" y="40" width="22" height="166" fill="#060708"/>
    <rect x="200" y="40" width="92" height="166" fill="${D}" stroke="${CM}" stroke-width="2"/>
    <path d="M216 40V206 M280 40V206" stroke="#4b4f58" stroke-width="1.2"/>
    <circle cx="260" cy="126" r="7" fill="${BG}" stroke="${CM}" stroke-width="2"/>
    <path d="M260 126H284" stroke="${C}" stroke-width="4" stroke-linecap="round"/>
    <g transform="translate(202 122)">
      <g fill="#d6c584" stroke="${C}" stroke-width="1.8">
        <rect x="-94" y="-40" width="48" height="14" rx="7" transform="rotate(-20 -48 -33)"/>
        <rect x="-98" y="-12" width="50" height="14" rx="7"/>
        <rect x="-94" y="8" width="48" height="14" rx="7" transform="rotate(10 -48 15)"/>
        <rect x="-82" y="26" width="40" height="13" rx="6.5" transform="rotate(24 -44 32)"/>
        <rect x="-40" y="-52" width="14" height="32" rx="7" transform="rotate(28 -33 -36)"/>
      </g>
      <ellipse cx="-30" cy="0" rx="27" ry="25" fill="#d6c584" stroke="${C}" stroke-width="2"/>
      <rect x="-4" y="-19" width="18" height="40" rx="5" fill="#d6c584" stroke="${C}" stroke-width="1.8"/>
      <path d="M-2 -18 L12 -14 L10 20 L-2 19 Z" fill="${R}" opacity=".9"/>
      <path d="M-12 -6 q8 4 14 0" stroke="#a8935a" stroke-width="1.4" fill="none" opacity=".7"/>
    </g>
    <g fill="${R}"><ellipse cx="214" cy="166" rx="3" ry="5"/><ellipse cx="220" cy="182" rx="2.2" ry="3.6" opacity=".8"/><ellipse cx="206" cy="182" rx="2" ry="3.2" opacity=".7"/></g>`;

  /* 06 잘린 팔·다리 */
  ART[6] = `
    <path d="M18 204H302" stroke="${stem}" stroke-width="1.5"/>
    <ellipse cx="170" cy="200" rx="110" ry="8" fill="#000" opacity=".35"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M74 118 L150 102 L192 132 L256 142" stroke="${CM}" stroke-width="40"/>
      <path d="M74 118 L150 102 L192 132 L256 142" stroke="#cdb7a4" stroke-width="34"/>
      <path d="M118 188 L166 197 L216 188" stroke="${CM}" stroke-width="25"/>
      <path d="M118 188 L166 197 L216 188" stroke="#cdb7a4" stroke-width="20"/>
    </g>
    <g stroke="#8f7c6a" stroke-width="1.2" fill="none" opacity=".7">
      <path d="M104 104l8 30M122 100l8 30M162 96l8 30M180 104l8 28M212 116l8 30M230 124l8 28M142 182l4 22M160 186l4 20"/>
    </g>
    <path d="M150 102 l7 24 M188 122 l9 22 M248 132 l9 20" stroke="${R}" stroke-width="5" fill="none"/>
    <ellipse cx="72" cy="118" rx="9" ry="19" fill="${R}" stroke="${CM}" stroke-width="2"/>
    <ellipse cx="72" cy="118" rx="4.5" ry="10" fill="#7c1f20"/>
    <ellipse cx="218" cy="188" rx="8" ry="12" fill="${R}" stroke="${CM}" stroke-width="2"/>
    <ellipse cx="218" cy="188" rx="3.5" ry="6" fill="#7c1f20"/>
    <g fill="${R}"><circle cx="60" cy="140" r="3"/><circle cx="52" cy="154" r="2"/><ellipse cx="92" cy="196" rx="16" ry="4" opacity=".55"/></g>`;

  /* 07 비닐 시체 더미 */
  ART[7] = `
    <path d="M18 200H302" stroke="${stem}" stroke-width="1.5"/>
    <ellipse cx="166" cy="196" rx="130" ry="9" fill="#000" opacity=".4"/>
    <path d="M42 168 C40 140 70 126 104 126 C140 110 198 106 240 120 C274 124 294 142 288 164 C284 182 258 188 232 186 L76 186 C56 186 44 180 42 168 Z" fill="${D}" stroke="${CM}" stroke-width="2.2"${S}/>
    <path d="M286 150 q14 -10 20 -4 q-8 6 -12 14 M288 156 q14 4 18 12 q-10 0 -18 -2" stroke="${CM}" stroke-width="2" fill="none"/>
    <g stroke="#6f93a8" stroke-width="7" fill="none" opacity=".95">
      <path d="M104 126 C98 146 98 166 104 186"/><path d="M150 114 C143 138 143 164 150 186"/>
      <path d="M198 112 C191 138 191 164 198 186"/><path d="M246 122 C240 142 240 164 246 184"/>
    </g>
    <g stroke="#a9c4d3" stroke-width="1.4" fill="none" opacity=".8">
      <path d="M104 128 C99 146 99 166 104 184"/><path d="M150 116 C144 138 144 164 150 184"/><path d="M198 114 C192 138 192 164 198 184"/>
    </g>
    <g stroke="${C}" stroke-width="1.2" fill="none" opacity=".35">
      <path d="M64 146 q18 -6 36 -4M120 140 q22 -4 44 -2M212 136 q20 2 40 10M74 170 q14 4 28 2"/>
    </g>
    <path d="M52 158 q10 -4 18 2 l-2 12 q-10 2 -16 -4 Z" fill="#cdb7a4" stroke="${CM}" stroke-width="1.6"/>
    <path d="M56 160v10M61 159v11M66 160v10" stroke="#8f7c6a" stroke-width="1" opacity=".8"/>`;

  /* 08 빛나는 두 눈 (TOP 5) */
  ART[8] = `
    <path d="M20 92H300" stroke="${CM}" stroke-width="3"/>
    <path d="M44 92V206 M280 92V206" stroke="${CM}" stroke-width="2.4"/>
    <path d="M44 92H280V206H44Z" fill="#0a0b0d" opacity=".55"/>
    <g opacity=".5" stroke="${DIM}" stroke-width="1"><path d="M60 110h40M60 122h28M232 110h30M238 122h22"/></g>
    <rect x="150" y="86" width="20" height="52" rx="4" fill="#23262b" stroke="${DIM}" stroke-width="1.4" stroke-dasharray="3 3"/>
    <circle cx="160" cy="100" r="3.4" fill="${Y}"/>
    <path d="M146 118 L174 118 L200 190 Q160 198 120 190 Z" fill="#24272d" stroke="${CM}" stroke-width="2.2"${S}/>
    <path d="M120 190 Q160 198 200 190" stroke="${CM}" stroke-width="2" fill="none"/>
    <circle cx="137" cy="156" r="19" fill="${R}" opacity=".18"/><circle cx="183" cy="156" r="19" fill="${R}" opacity=".18"/>
    <path d="M126 155 Q137 143 149 155 Q137 165 126 155 Z" fill="${R2}"/>
    <path d="M171 155 Q183 143 195 155 Q183 165 171 155 Z" fill="${R2}"/>
    <path d="M131 155 Q137 149 144 155 Q137 159 131 155 Z" fill="${Y}"/>
    <path d="M176 155 Q183 149 190 155 Q183 159 176 155 Z" fill="${Y}"/>
    <g stroke="${R2}" stroke-width="1.4" opacity=".55" fill="none"><path d="M126 155l-20 4M149 155l16 6M171 155l-16 6M195 155l20 4"/></g>
    <g fill="#000" opacity=".4"><ellipse cx="160" cy="200" rx="52" ry="6"/></g>
    <text x="20" y="26" font-size="9" fill="${CM}" letter-spacing="1">책상 밑 · 어두운 구석</text>`;

  /* 09 벽에서 튀어나온 얼굴 */
  ART[9] = `
    <path d="M36 24V204" stroke="${stem}" stroke-width="1.5"/>
    <path d="M88 24 L104 54 L92 82 L108 108 L94 136 L110 164 L96 190 L104 204 L156 204 L150 178 L166 150 L152 120 L168 90 L154 60 L162 24 Z" fill="#060708"/>
    <path d="M62 72 l16 -8 l-4 16 M64 140 l18 6 l-10 12" stroke="#3b3e46" stroke-width="1.2" fill="none"/>
    <circle cx="166" cy="106" r="48" fill="${C}" stroke="#ffffff" stroke-width="1.6"/>
    <path d="M138 150 l-12 18 l20 -8 Z" fill="${C}" stroke="#ffffff" stroke-width="1.2"/>
    <ellipse cx="148" cy="96" rx="11" ry="14" fill="#15161a"/>
    <ellipse cx="184" cy="96" rx="11" ry="14" fill="#15161a"/>
    <circle cx="148" cy="98" r="2.4" fill="${C}"/><circle cx="184" cy="98" r="2.4" fill="${C}"/>
    <path d="M166 108 l-3 10 l6 0" stroke="#5e584d" stroke-width="2" fill="none"/>
    <path d="M142 130 Q166 148 192 128" stroke="#15161a" stroke-width="3" fill="none"/>
    <g stroke="#15161a" stroke-width="1.6"><path d="M152 130l-4 8M162 136l-4 8M174 138l-4 8M184 134l-4 8"/></g>
    <g stroke="#1a1b20" stroke-width="3.4" fill="none" stroke-linecap="round">
      <path d="M140 68 C120 84 112 108 108 136"/><path d="M150 60 C130 76 122 100 120 126"/>
      <path d="M164 56 C146 68 138 88 138 108"/><path d="M178 58 C196 72 204 96 206 120"/>
      <path d="M190 66 C210 82 220 108 224 132"/><path d="M200 78 C220 96 228 116 232 140"/>
    </g>
    <g stroke="#6b665c" stroke-width="1" fill="none" opacity=".6">
      <path d="M140 68 C120 84 112 108 108 136"/><path d="M178 58 C196 72 204 96 206 120"/><path d="M190 66 C210 82 220 108 224 132"/>
    </g>
    <path d="M248 46 l10 -10 M252 60 l14 -4 M244 34 l2 -14" stroke="${CM}" stroke-width="1.2" fill="none" opacity=".5"/>`;

  /* 10 뒤돌아보는 실루엣 */
  ART[10] = `
    <rect x="18" y="22" width="196" height="184" fill="#1b1e23"/>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>
    <g stroke="#262a31" stroke-width="1.2"><path d="M40 22V206M66 22V206M92 22V206M118 22V206"/></g>
    <ellipse cx="206" cy="200" rx="42" ry="6" fill="#000" opacity=".45"/>
    <path d="M176 188 C176 156 186 128 202 112 C206 104 206 92 208 80 A24 24 0 0 1 256 82 L256 188 Z" fill="#0b0c0f" stroke="${CM}" stroke-width="1.6"/>
    <path d="M178 186 L160 200 H202" fill="#0b0c0f" stroke="${CM}" stroke-width="1.6"/>
    <rect x="214" y="20" width="88" height="186" fill="#23262c" stroke="${CM}" stroke-width="2.2"/>
    <path d="M240 26V200 M268 26V200" stroke="#3a3e46" stroke-width="1.5"/>
    <g stroke="#4a4f59" stroke-width="1.6"><path d="M222 52h14M222 60h14M250 52h14M250 60h14M278 52h14M278 60h14"/></g>
    <g transform="translate(52 100)">
      <path d="M-16 0 Q0 -12 16 0 Q0 12 -16 0 Z" fill="none" stroke="${CM}" stroke-width="1.8"/>
      <circle cx="0" cy="0" r="5" fill="${CM}"/>
    </g>
    <path d="M70 100 L200 92" stroke="${CM}" stroke-width="1.2" stroke-dasharray="3 4" opacity=".75"/>
    <text x="128" y="82" text-anchor="middle" font-size="9" fill="${CM}">1~2m</text>
    <path d="M132 120 l-10 -6 v12 Z" fill="none" stroke="${CM}" stroke-width="1.4"/>`;

  /* 11 피 튀긴 비닐창 */
  ART[11] = `
    <rect x="70" y="24" width="180" height="166" fill="#181f25" stroke="${CM}" stroke-width="2.6"/>
    <path d="M160 24V190 M70 107H250" stroke="${CM}" stroke-width="2" opacity=".8"/>
    <rect x="62" y="17" width="196" height="180" fill="none" stroke="#9fb6c0" stroke-width="1.2" opacity=".5"/>
    <g fill="${Y}" opacity=".85"><rect x="58" y="13" width="16" height="7" rx="2" transform="rotate(-30 66 16)"/><rect x="246" y="13" width="16" height="7" rx="2" transform="rotate(30 254 16)"/><rect x="58" y="194" width="16" height="7" rx="2" transform="rotate(30 66 197)"/><rect x="246" y="194" width="16" height="7" rx="2" transform="rotate(-30 254 197)"/></g>
    <path d="M132 74 l10 -12 l8 10 l12 -8 l4 14 l14 2 l-8 12 l10 10 l-14 6 l-2 14 l-14 -6 l-10 10 l-6 -14 l-14 -2 l8 -12 l-10 -10 Z" fill="${R}"/>
    <path d="M140 112 C136 140 140 160 132 186 L146 186 C150 158 148 136 152 112 Z" fill="${R}" opacity=".85"/>
    <path d="M186 150 C184 162 186 174 182 186 L192 186 C194 172 192 160 194 150 Z" fill="${R}" opacity=".8"/>
    <g fill="${R}">
      <circle cx="102" cy="62" r="6"/><circle cx="90" cy="84" r="3"/><circle cx="116" cy="44" r="2.6"/><circle cx="172" cy="50" r="5"/><circle cx="196" cy="66" r="3.4"/>
      <circle cx="212" cy="44" r="2.2"/><circle cx="222" cy="86" r="4.6"/><circle cx="236" cy="112" r="2.4"/><circle cx="88" cy="120" r="3.4"/>
      <circle cx="108" cy="142" r="2.2"/><circle cx="206" cy="128" r="2.6"/><circle cx="216" cy="158" r="4"/><circle cx="94" cy="164" r="2.4"/>
      <circle cx="174" cy="168" r="3"/><circle cx="232" cy="170" r="2.2"/><circle cx="150" cy="40" r="2"/>
    </g>
    <g fill="${R}" opacity=".7"><circle cx="118" cy="96" r="1.8"/><circle cx="182" cy="92" r="2"/><circle cx="164" cy="122" r="1.6"/><circle cx="100" cy="102" r="1.4"/><circle cx="230" cy="140" r="1.6"/></g>
    <g transform="translate(38 188) rotate(-32)">
      <rect x="-4" y="-5" width="58" height="10" rx="5" fill="#9fb6c0" stroke="${CM}" stroke-width="1.5"/>
      <rect x="52" y="-7" width="24" height="14" rx="3" fill="${CM}"/>
      <g stroke="${R}" stroke-width="2"><path d="M56 -9v18M61 -9v18M66 -9v18M71 -9v18"/></g>
    </g>
    <g fill="${R}"><circle cx="116" cy="130" r="1.6"/><circle cx="124" cy="118" r="1.2"/><circle cx="108" cy="112" r="1.4"/></g>`;

  /* 12 머리카락 커튼 (TOP 5) */
  ART[12] = `
    <path d="M92 28V206 M228 28V206 M92 28H228" stroke="${CM}" stroke-width="3" fill="none"/>
    <rect x="96" y="32" width="128" height="172" fill="#08090b"/>
    <ellipse cx="180" cy="118" rx="10" ry="6" fill="${C}"/>
    <circle cx="180" cy="118" r="3.2" fill="#15161a"/>
    <path d="M170 108 q10 -6 20 0" stroke="${C}" stroke-width="1.6" fill="none" opacity=".7"/>
    <rect x="98" y="36" width="124" height="16" fill="${D}" stroke="${CM}" stroke-width="1.8"/>
    <g fill="${Y}"><rect x="106" y="32" width="12" height="8" rx="1.5"/><rect x="156" y="32" width="12" height="8" rx="1.5"/><rect x="206" y="32" width="12" height="8" rx="1.5"/></g>
    <g stroke="${D}" stroke-width="7" fill="none" stroke-linecap="round">
      <path d="M104 52 C102 98 106 140 103 188"/><path d="M112 52 C110 104 114 150 111 196"/><path d="M120 52 C122 92 118 128 121 164"/>
      <path d="M128 52 C126 110 130 152 127 192"/><path d="M136 52 C138 96 134 136 137 174"/><path d="M144 52 C142 106 146 150 143 190"/>
      <path d="M152 52 C154 100 150 142 153 180"/><path d="M160 52 C158 94 162 120 159 148"/><path d="M168 52 C170 88 166 108 169 136"/>
      <path d="M192 52 C190 86 194 112 191 140"/><path d="M200 52 C202 98 198 140 201 182"/><path d="M208 52 C206 108 210 150 207 194"/>
      <path d="M216 52 C218 96 214 134 217 170"/><path d="M224 52 C222 108 226 148 223 188"/>
    </g>
    <g stroke="${CM}" stroke-width="1" fill="none" opacity=".28">
      <path d="M104 54 C102 98 106 140 103 186"/><path d="M120 54 C122 92 118 128 121 162"/><path d="M144 54 C142 106 146 150 143 188"/>
      <path d="M168 54 C170 88 166 108 169 134"/><path d="M192 54 C190 86 194 112 191 138"/><path d="M216 54 C218 96 214 134 217 168"/>
    </g>
    <path d="M54 150 C64 144 74 144 86 150" stroke="${CM}" stroke-width="1.4" fill="none" stroke-dasharray="3 3"/>
    <path d="M84 150 l-9 -4 v8 Z" fill="${CM}"/>
    <text x="46" y="176" text-anchor="middle" font-size="9" fill="${CM}">스윽</text>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>`;

  /* 13 피 손바닥·끌린 자국 */
  ART[13] = `
    <rect x="14" y="14" width="292" height="192" fill="#191b20"/>
    <g transform="rotate(-2 160 110)">
      <rect x="70" y="24" width="190" height="168" fill="#000" opacity=".35"/>
      <rect x="66" y="20" width="190" height="168" fill="#e6deca"/>
      <g fill="${Y}" opacity=".9"><rect x="60" y="15" width="18" height="8" rx="2" transform="rotate(-30 69 19)"/><rect x="244" y="15" width="18" height="8" rx="2" transform="rotate(30 253 19)"/><rect x="60" y="186" width="18" height="8" rx="2" transform="rotate(30 69 190)"/><rect x="244" y="186" width="18" height="8" rx="2" transform="rotate(-30 253 190)"/></g>
      <g fill="${R}">
        <ellipse cx="126" cy="92" rx="21" ry="23"/>
        <rect x="104" y="40" width="11" height="42" rx="5.5" transform="rotate(-12 110 60)"/>
        <rect x="116" y="32" width="11" height="48" rx="5.5" transform="rotate(-3 121 56)"/>
        <rect x="129" y="34" width="11" height="46" rx="5.5" transform="rotate(6 134 57)"/>
        <rect x="141" y="44" width="10" height="38" rx="5" transform="rotate(15 146 63)"/>
        <rect x="148" y="76" width="11" height="30" rx="5.5" transform="rotate(48 154 90)"/>
      </g>
      <g fill="${R}" opacity=".88">
        <path d="M112 112 C110 138 114 156 108 184 L118 184 C122 158 120 138 122 112 Z"/>
        <path d="M128 114 C127 140 130 160 126 184 L138 184 C140 158 138 138 140 114 Z"/>
        <path d="M146 110 C146 134 148 154 146 176 L154 176 C156 152 154 132 154 110 Z"/>
      </g>
      <g fill="${R}" opacity=".9">
        <ellipse cx="204" cy="140" rx="13" ry="14"/>
        <rect x="192" y="114" width="8" height="28" rx="4"/><rect x="201" y="110" width="8" height="32" rx="4"/><rect x="210" y="112" width="8" height="30" rx="4"/><rect x="218" y="122" width="7" height="24" rx="3.5" transform="rotate(20 220 134)"/>
      </g>
      <path d="M198 154 C198 166 200 174 198 184 L206 184 C208 174 206 162 206 154 Z" fill="${R}" opacity=".8"/>
      <g fill="${R}" opacity=".55"><circle cx="162" cy="70" r="2"/><circle cx="96" cy="92" r="2.4"/><circle cx="236" cy="150" r="1.8"/><circle cx="184" cy="100" r="1.4"/><circle cx="102" cy="146" r="1.6"/></g>
    </g>`;

  /* 14 피 묻은 붕대 휘감기 */
  ART[14] = `
    <rect x="206" y="26" width="96" height="178" fill="#1d2025" stroke="${CM}" stroke-width="2.2"/>
    <circle cx="232" cy="116" r="7" fill="${BG}" stroke="${CM}" stroke-width="2"/>
    <path d="M232 116H262" stroke="${C}" stroke-width="4.5" stroke-linecap="round"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M40 66 L40 154 M40 74 L76 74" stroke="${CM}" stroke-width="4"/>
      <path d="M86 156 C122 118 170 136 220 118" stroke="#a79e8a" stroke-width="13"/>
      <path d="M86 156 C122 118 170 136 220 118" stroke="#ebe3d1" stroke-width="10"/>
      <ellipse cx="232" cy="116" rx="16" ry="23" stroke="#a79e8a" stroke-width="12" fill="none"/>
      <ellipse cx="232" cy="116" rx="16" ry="23" stroke="#ebe3d1" stroke-width="9" fill="none"/>
      <path d="M230 138 C208 168 158 174 112 176" stroke="#a79e8a" stroke-width="12"/>
      <path d="M230 138 C208 168 158 174 112 176" stroke="#ebe3d1" stroke-width="9"/>
      <path d="M74 164 C66 128 56 100 44 80" stroke="#a79e8a" stroke-width="11"/>
      <path d="M74 164 C66 128 56 100 44 80" stroke="#ebe3d1" stroke-width="8"/>
    </g>
    <g stroke="#b3aa96" stroke-width="1" opacity=".8">
      <path d="M112 140l5 9M148 132l5 10M184 126l4 11M204 152l-8 8M166 166l-3 10M128 168l-2 10M64 130l10 -2M56 108l9 -2"/>
    </g>
    <g fill="${R}"><ellipse cx="150" cy="142" rx="4" ry="6"/><circle cx="188" cy="140" r="3"/><circle cx="96" cy="136" r="2.4"/><circle cx="66" cy="112" r="2"/><circle cx="208" cy="158" r="2.4"/></g>
    <ellipse cx="60" cy="178" rx="24" ry="24" fill="#ebe3d1" stroke="${CM}" stroke-width="2"/>
    <circle cx="60" cy="178" r="8.5" fill="${D}" stroke="${CM}" stroke-width="1.6"/>
    <path d="M58 198 C70 196 80 190 86 180" stroke="#ebe3d1" stroke-width="8" fill="none" stroke-linecap="round"/>
    <g fill="${R}"><circle cx="52" cy="162" r="2"/><circle cx="76" cy="170" r="1.6"/><ellipse cx="40" cy="202" rx="12" ry="3" opacity=".6"/></g>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>`;

  /* 15 보이지 않는 거미줄 (TOP 5) */
  ART[15] = `
    <rect x="0" y="20" width="36" height="186" fill="#1d2025"/>
    <path d="M36 20V206" stroke="${CM}" stroke-width="2"/>
    <rect x="284" y="20" width="36" height="186" fill="#1d2025"/>
    <path d="M284 20V206" stroke="${CM}" stroke-width="2"/>
    <path d="M36 22H284 M36 204H284" stroke="${stem}" stroke-width="1.5"/>
    <g fill="none" stroke="${B}" stroke-width="1.3" opacity=".9">
      <path d="M36 88 Q160 104 284 94"/>
      <path d="M36 114 Q160 108 284 92"/>
      <path d="M36 96 Q160 118 284 126"/>
      <path d="M36 130 Q160 144 284 138"/>
      <path d="M36 146 Q160 140 284 122"/>
      <path d="M36 152 Q160 160 284 154"/>
      <path d="M120 90 Q132 124 126 160"/>
      <path d="M222 96 Q214 130 218 158"/>
    </g>
    <g fill="#ffffff" opacity=".8"><circle cx="129" cy="107" r="1.5"/><circle cx="190" cy="106" r="1.5"/><circle cx="163" cy="128" r="1.4"/><circle cx="218" cy="124" r="1.5"/><circle cx="82" cy="104" r="1.3"/><circle cx="254" cy="136" r="1.3"/></g>
    <g stroke="${CM}" stroke-width="1.2">
      <path d="M36 88h10 M36 114h10 M36 130h10 M36 152h10"/>
    </g>
    <text x="50" y="84" font-size="8" fill="${CM}">이마</text>
    <text x="50" y="126" font-size="8" fill="${CM}">눈높이</text>
    <text x="50" y="162" font-size="8" fill="${CM}">볼</text>
    <circle cx="128" cy="182" r="17" fill="#0b0c0f" stroke="${CM}" stroke-width="1.6"/>
    <path d="M92 206 C94 192 108 184 128 184 C148 184 162 192 164 206 Z" fill="#0b0c0f" stroke="${CM}" stroke-width="1.6"/>
    <path d="M152 162 l6 -14 l4 14 l14 2 l-12 8 l4 14 l-12 -8 l-12 8 l4 -14 l-12 -8 Z" fill="${R2}" opacity=".9"/>
    <path d="M144 76 q10 22 2 46" stroke="${CM}" stroke-width="1.2" fill="none" stroke-dasharray="2 3" opacity=".7"/>`;

  /* 16 박스 묘비·경고판 */
  ART[16] = `
    <path d="M18 196H302" stroke="${stem}" stroke-width="1.5"/>
    <g stroke="${DIM}" stroke-width="1.4" fill="none" opacity=".7"><path d="M32 196l-4 -10 M38 196l2 -9 M70 196l-3 -10 M76 196l2 -8 M246 196l-4 -9 M252 196l2 -10 M270 196l-3 -10 M276 196l2 -8 M296 196l-3 -9"/></g>
    <path d="M104 196 V96 A56 56 0 0 1 216 96 V196 Z" fill="#4a4f57" stroke="${CM}" stroke-width="2.6"${S}/>
    <path d="M216 102 L228 104 V196 H216 Z" fill="#33373e" stroke="${CM}" stroke-width="2"/>
    <path d="M216 110 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6 l-6 6 l6 6" stroke="${DIM}" stroke-width="1.2" fill="none"/>
    <path d="M136 74 V52 M126 62 H146" stroke="${R}" stroke-width="4" stroke-linecap="round"/>
    <text x="160" y="124" text-anchor="middle" font-size="30" font-family="Georgia, 'Times New Roman', serif" font-weight="700" fill="${C}" letter-spacing="3">R.I.P</text>
    <text x="160" y="160" text-anchor="middle" font-size="15" font-weight="700" fill="${R2}" letter-spacing="1">뒤돌지 마</text>
    <text x="160" y="180" text-anchor="middle" font-size="10" fill="${CM}" letter-spacing="3">1 - 9</text>
    <path d="M124 108 l10 16 l-6 10 l8 14" stroke="#2c3036" stroke-width="1.6" fill="none"/>
    <path d="M48 196 L74 170 L84 196" fill="#3d4149" stroke="${CM}" stroke-width="1.8"${S}/>
    <g stroke="${CM}" stroke-width="2" fill="none" stroke-linecap="round"><circle cx="262" cy="182" r="7"/><circle cx="278" cy="182" r="7"/><path d="M262 182l22 -12M278 182l-22 -12"/></g>
    <circle cx="46" cy="184" r="10" fill="none" stroke="${CM}" stroke-width="1.8"/><circle cx="46" cy="184" r="3" fill="${CM}"/>`;

  /* 17 정체 모를 표본병 */
  ART[17] = `
    <rect x="14" y="14" width="292" height="192" fill="#16181d"/>
    <path d="M18 196H302" stroke="${stem}" stroke-width="1.5"/>
    <polygon points="52,178 128,110 196,112 196,186 52,188" fill="${Y}" opacity=".1"/>
    <rect x="16" y="168" width="42" height="24" rx="5" fill="#24272d" stroke="${CM}" stroke-width="1.8"/>
    <circle cx="52" cy="180" r="4.4" fill="${Y}"/>
    <path d="M58 180 L132 118 M58 182 L132 168 M58 178 L132 96" stroke="${Y}" stroke-width="1" opacity=".45" stroke-dasharray="3 4" fill="none"/>
    <path d="M148 52 H172 V70 C190 84 196 98 196 120 V176 Q196 192 180 192 H140 Q124 192 124 176 V120 C124 98 130 84 148 70 Z" fill="#1c2229" stroke="${CM}" stroke-width="2.4"${S}/>
    <path d="M127 116 Q160 108 193 116 V176 Q193 189 180 189 H140 Q127 189 127 176 Z" fill="#6b4a2f" opacity=".92"/>
    <path d="M127 116 Q160 108 193 116" stroke="#9b6f45" stroke-width="1.6" fill="none"/>
    <g transform="translate(160 148) rotate(-18)">
      <path d="M-14 4 Q-20 -2 -16 -14 Q-12 -22 -8 -12 L-6 -2 Q-2 -22 2 -24 Q6 -20 4 -2 Q10 -22 14 -20 Q17 -14 12 0 Q20 -12 22 -8 Q22 0 16 6 Q14 14 6 18 L-8 18 Q-16 14 -14 4 Z" fill="#d6c584" stroke="${C}" stroke-width="1.5"/>
    </g>
    <path d="M144 128 q10 4 20 0 q8 8 4 14 q-14 6 -28 0 q-4 -8 4 -14 Z" fill="#e6deca" opacity=".75"/>
    <g fill="none" stroke="${C}" stroke-width="1" opacity=".55"><circle cx="142" cy="156" r="3"/><circle cx="150" cy="132" r="2.2"/><circle cx="176" cy="170" r="2.6"/><circle cx="150" cy="178" r="1.6"/></g>
    <path d="M133 124 V178" stroke="${C}" stroke-width="2" opacity=".28" stroke-linecap="round"/>
    <rect x="147" y="40" width="26" height="12" rx="3" fill="${D}" stroke="${CM}" stroke-width="1.8"/>
    <path d="M172 66 L204 98" stroke="${CM}" stroke-width="1" fill="none"/>
    <g transform="translate(208 102) rotate(8)"><rect x="-14" y="-12" width="28" height="26" rx="3" fill="${C}"/><text x="0" y="7" text-anchor="middle" font-size="18" font-weight="700" fill="${R}">?</text></g>
    <g fill="${C}" opacity=".5"><circle cx="208" cy="52" r="2"/><circle cx="228" cy="72" r="1.4"/><circle cx="98" cy="64" r="1.8"/></g>`;

  /* 18 광기 낙서 도배 */
  ART[18] = `
    <rect x="10" y="12" width="300" height="196" fill="#191b20"/>
    <g font-weight="700">
      <g transform="rotate(-7 56 58)">
        <rect x="35" y="32" width="52" height="64" fill="#000" opacity=".3"/>
        <rect x="30" y="26" width="52" height="64" fill="#ded5c2"/>
        <text x="56" y="52" text-anchor="middle" font-size="13" fill="${R}">나가지</text><text x="56" y="72" text-anchor="middle" font-size="13" fill="${R}">마</text>
      </g>
      <g transform="rotate(5 122 50)">
        <rect x="93" y="22" width="50" height="62" fill="#000" opacity=".3"/>
        <rect x="88" y="16" width="50" height="62" fill="#d4cab5"/>
        <text x="113" y="42" text-anchor="middle" font-size="15" fill="#1b1a18">옆을</text><text x="113" y="62" text-anchor="middle" font-size="15" fill="#1b1a18">봐</text>
      </g>
      <g transform="rotate(-3 178 64)">
        <rect x="152" y="38" width="56" height="60" fill="#000" opacity=".3"/>
        <rect x="147" y="32" width="56" height="60" fill="#e6deca"/>
        <text x="175" y="72" text-anchor="middle" font-size="27" fill="${R}">1-9</text>
      </g>
      <g transform="rotate(8 240 54)">
        <rect x="213" y="24" width="54" height="64" fill="#000" opacity=".3"/>
        <rect x="208" y="18" width="54" height="64" fill="#ded5c2"/>
        <text x="235" y="44" text-anchor="middle" font-size="14" fill="#1b1a18">도망</text><text x="235" y="64" text-anchor="middle" font-size="14" fill="#1b1a18">쳐</text>
      </g>
      <g transform="rotate(-10 274 132)">
        <rect x="252" y="104" width="48" height="58" fill="#000" opacity=".3"/>
        <rect x="247" y="98" width="48" height="58" fill="#d4cab5"/>
        <text x="271" y="134" text-anchor="middle" font-size="26" fill="${R}">12</text>
      </g>
      <g transform="rotate(5 76 142)">
        <rect x="48" y="114" width="56" height="60" fill="#000" opacity=".3"/>
        <rect x="43" y="108" width="56" height="60" fill="#e6deca"/>
        <text x="71" y="128" text-anchor="middle" font-size="11" fill="#1b1a18">뒤돌지</text><text x="71" y="146" text-anchor="middle" font-size="13" fill="#1b1a18">마</text>
        <path d="M44 138 l54 -4" stroke="#b3aa96" stroke-width="1"/>
      </g>
      <g transform="rotate(-6 142 140)">
        <rect x="119" y="110" width="50" height="62" fill="#000" opacity=".3"/>
        <rect x="114" y="104" width="50" height="62" fill="#ded5c2"/>
        <text x="139" y="130" text-anchor="middle" font-size="15" fill="#1b1a18">LOSE</text>
        <path d="M120 144 q20 8 38 -4 M122 154 q18 6 34 -4" stroke="${R}" stroke-width="1.6" fill="none"/>
      </g>
      <g transform="rotate(7 204 148)">
        <rect x="180" y="120" width="50" height="56" fill="#000" opacity=".3"/>
        <rect x="175" y="114" width="50" height="56" fill="#e6deca"/>
        <text x="200" y="152" text-anchor="middle" font-size="30" fill="${R}">봐</text>
      </g>
      <g transform="rotate(13 250 184)">
        <rect x="229" y="160" width="44" height="46" fill="#000" opacity=".3"/>
        <rect x="224" y="154" width="44" height="46" fill="#d4cab5"/>
        <text x="246" y="184" text-anchor="middle" font-size="16" fill="#1b1a18">1-9</text>
      </g>
    </g>
    <g fill="${Y}" opacity=".85"><rect x="50" y="27" width="11" height="6" rx="1" transform="rotate(-8 55 30)"/><rect x="108" y="17" width="11" height="6" rx="1" transform="rotate(6 113 20)"/><rect x="170" y="33" width="11" height="6" rx="1"/><rect x="230" y="19" width="11" height="6" rx="1" transform="rotate(8 235 22)"/><rect x="266" y="99" width="11" height="6" rx="1" transform="rotate(-10 271 102)"/><rect x="62" y="109" width="11" height="6" rx="1" transform="rotate(5 67 112)"/></g>
    <path d="M24 196 q14 -10 26 0 M270 196 q10 -8 20 0" stroke="${DIM}" stroke-width="1.2" fill="none" opacity=".6"/>`;

  /* 19 붉은 공포 조명 */
  ART[19] = `
    <rect x="10" y="12" width="300" height="194" fill="#0d0e11"/>
    <path d="M240 20V200 M18 200H302" stroke="${stem}" stroke-width="1.5"/>
    <polygon points="94,166 310,84 310,220 94,196" fill="${R}" opacity=".14"/>
    <polygon points="94,168 310,138 310,210 94,190" fill="${R}" opacity=".14"/>
    <polygon points="94,168 310,166 310,204 94,192" fill="${R}" opacity=".12"/>
    <g fill="${C}" opacity=".4"><circle cx="150" cy="166" r="1.4"/><circle cx="196" cy="150" r="1.2"/><circle cx="232" cy="164" r="1.6"/><circle cx="176" cy="182" r="1.1"/><circle cx="264" cy="146" r="1.2"/></g>
    <path d="M262 201 C250 176 246 150 254 124 C258 108 250 94 256 76 C262 60 274 56 280 70 C286 86 278 100 282 118 C286 146 292 172 286 201 Z" fill="#050607" opacity=".92"/>
    <path d="M250 96 C240 82 236 66 238 50 C248 62 254 76 258 88 Z M264 64 C262 46 266 34 272 24 C276 40 276 54 274 68 Z M282 70 C288 52 296 42 304 36 C302 54 296 68 288 80 Z M234 126 C220 116 210 104 204 90 C220 96 234 106 244 118 Z" fill="#050607" opacity=".92"/>
    <rect x="20" y="164" width="46" height="26" rx="5" fill="#24272d" stroke="${CM}" stroke-width="1.8"/>
    <circle cx="66" cy="177" r="5" fill="${Y}"/>
    <path d="M58 160 L96 148 V206 L58 194 Z" fill="${R}" opacity=".6"/>
    <g fill="${Y}" opacity=".8"><rect x="64" y="158" width="8" height="6" transform="rotate(-12 68 161)"/><rect x="64" y="192" width="8" height="6" transform="rotate(12 68 195)"/></g>
    <circle cx="70" cy="177" r="13" fill="${R2}" opacity=".35"/>
    <text x="20" y="30" font-size="9" fill="${CM}" letter-spacing="1">LED 손전등만 · 불 금지</text>`;

  /* 20 그림자 손바닥 확대 */
  ART[20] = `
    <rect x="176" y="14" width="134" height="192" fill="#1c1f24"/>
    <path d="M176 14V206" stroke="${CM}" stroke-width="2"/>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>
    <polygon points="54,150 176,70 176,196 54,156" fill="${Y}" opacity=".08"/>
    <g fill="none" stroke="${Y}" stroke-width="1" stroke-dasharray="3 4" opacity=".45">
      <path d="M56 148 L240 26"/><path d="M56 150 L256 62"/><path d="M56 152 L262 120"/><path d="M56 154 L258 172"/>
    </g>
    <g transform="translate(250 180) scale(1.72)" fill="#050608" opacity=".94">
      <rect x="-20" y="-36" width="40" height="38" rx="10"/>
      <path d="M-20 -30 Q-31 -58 -35 -80 Q-24 -62 -12 -32 Z"/>
      <path d="M-14 -34 Q-16 -66 -14 -88 Q-6 -64 -3 -34 Z"/>
      <path d="M-2 -34 Q1 -68 6 -90 Q12 -64 11 -34 Z"/>
      <path d="M10 -32 Q17 -60 27 -78 Q25 -54 20 -29 Z"/>
      <path d="M18 -12 Q34 -18 42 -34 Q37 -12 21 1 Z"/>
    </g>
    <g transform="translate(122 158) scale(0.62)" fill="#2a2d33" stroke="${C}" stroke-width="2.4">
      <rect x="-20" y="-36" width="40" height="38" rx="10"/>
      <path d="M-20 -30 Q-31 -58 -35 -80 Q-24 -62 -12 -32 Z"/>
      <path d="M-14 -34 Q-16 -66 -14 -88 Q-6 -64 -3 -34 Z"/>
      <path d="M-2 -34 Q1 -68 6 -90 Q12 -64 11 -34 Z"/>
      <path d="M10 -32 Q17 -60 27 -78 Q25 -54 20 -29 Z"/>
      <path d="M18 -12 Q34 -18 42 -34 Q37 -12 21 1 Z"/>
    </g>
    <rect x="16" y="138" width="42" height="24" rx="5" fill="#24272d" stroke="${CM}" stroke-width="1.8"/>
    <circle cx="53" cy="150" r="4.5" fill="${Y}"/>
    <path d="M58 150 L100 126 M58 152 L100 166" stroke="${Y}" stroke-width="1" opacity=".4" stroke-dasharray="3 4" fill="none"/>
    <text x="122" y="198" text-anchor="middle" font-size="8" fill="${CM}">종이 컷아웃</text>
    <text x="250" y="200" text-anchor="middle" font-size="8" fill="${CM}">벽에 비친 그림자</text>`;

  /* 21 미스터리 촉감 박스 */
  ART[21] = `
    <path d="M18 196H302" stroke="${stem}" stroke-width="1.5"/>
    <g stroke="${CM}" stroke-width="2.2"${S}>
      <path d="M86 96 L232 96 L232 190 L86 190 Z" fill="#4a3d2f"/>
      <path d="M86 96 L110 64 L256 64 L232 96" fill="#5c4c39"/>
      <path d="M232 96 L256 64 L256 158 L232 190" fill="#3b3024"/>
    </g>
    <path d="M110 64 L256 64 L238 88 L100 88 Z" fill="#120e0a" stroke="${CM}" stroke-width="1.8"/>
    <g fill="none" stroke-linecap="round">
      <path d="M120 80 q10 -8 18 0 q8 8 16 0" stroke="${B}" stroke-width="3"/>
      <path d="M160 78 q10 -8 18 0 q8 8 16 0 q8 -8 14 0" stroke="#cfe2e6" stroke-width="2.2"/>
      <path d="M206 80 q8 -8 14 0" stroke="${B}" stroke-width="2.6"/>
      <path d="M126 84 q8 6 16 0" stroke="${CM}" stroke-width="2"/>
    </g>
    <ellipse cx="176" cy="76" rx="9" ry="4" fill="none" stroke="${Y}" stroke-width="2.4"/>
    <ellipse cx="220" cy="78" rx="7" ry="3.4" fill="none" stroke="${Y}" stroke-width="2.2"/>
    <circle cx="154" cy="144" r="27" fill="#0b0907" stroke="${CM}" stroke-width="2.6"/>
    <path d="M132 144 q22 -10 44 0" stroke="#3a2f24" stroke-width="1.4" fill="none"/>
    <path d="M20 138 L104 130 C122 128 144 130 152 140 C146 150 124 154 104 152 L20 158 Z" fill="#262a30" stroke="${CM}" stroke-width="2"/>
    <g stroke="${CM}" stroke-width="1.5" fill="none" stroke-linecap="round"><path d="M122 132 Q140 134 150 140"/><path d="M124 140 Q138 141 148 144"/><path d="M124 148 Q138 148 144 147"/></g>
    <path d="M28 136 L62 134 M28 160 L62 157" stroke="${DIM}" stroke-width="1.4"/>
    <g fill="${B}" opacity=".8"><circle cx="150" cy="176" r="2"/><circle cx="196" cy="176" r="1.6"/><circle cx="214" cy="164" r="1.4"/></g>
    <text x="164" y="112" text-anchor="middle" font-size="9" fill="${C}" letter-spacing="1">손을 넣어 찾아라</text>
    <text x="226" y="176" text-anchor="middle" font-size="16" font-weight="700" fill="${Y}">?</text>`;

  /* 22 눈알 촉감함 (TOP 5) */
  ART[22] = `
    <path d="M18 196H302" stroke="${stem}" stroke-width="1.5"/>
    <g stroke="${CM}" stroke-width="2.2"${S}>
      <path d="M74 92 L246 92 L246 188 L74 188 Z" fill="#4a3d2f"/>
      <path d="M74 92 L94 66 L236 66 L246 92" fill="#5c4c39"/>
    </g>
    <path d="M90 66 L236 66 L228 94 L82 94 Z" fill="#12262b" stroke="${CM}" stroke-width="1.8"/>
    <path d="M90 82 q70 -6 140 0" stroke="${B}" stroke-width="1.4" fill="none" opacity=".7"/>
    <g>
      <circle cx="112" cy="82" r="14" fill="#e9e1cf" stroke="#b3aa96" stroke-width="1.4"/><circle cx="112" cy="82" r="6.4" fill="#8a5a2b"/><circle cx="112" cy="82" r="3" fill="#15161a"/><circle cx="109" cy="79" r="1.6" fill="#fff"/>
      <circle cx="142" cy="84" r="13" fill="#e6deca" stroke="#b3aa96" stroke-width="1.4"/><circle cx="142" cy="84" r="6" fill="${R}"/><circle cx="142" cy="84" r="2.8" fill="#15161a"/><circle cx="139" cy="81" r="1.5" fill="#fff"/>
      <circle cx="172" cy="82" r="14" fill="#dfe8d4" stroke="#a9b59c" stroke-width="1.4"/><circle cx="172" cy="82" r="6.2" fill="#5f7f5a"/><circle cx="172" cy="82" r="2.8" fill="#15161a"/><circle cx="169" cy="79" r="1.6" fill="#fff"/>
      <circle cx="202" cy="84" r="13" fill="#e9e1cf" stroke="#b3aa96" stroke-width="1.4"/><circle cx="202" cy="84" r="6" fill="#7a3a3a"/><circle cx="202" cy="84" r="2.8" fill="#15161a"/><circle cx="199" cy="81" r="1.5" fill="#fff"/>
      <circle cx="228" cy="80" r="11" fill="#e6deca" stroke="#b3aa96" stroke-width="1.3"/><circle cx="228" cy="80" r="5" fill="${R}"/><circle cx="228" cy="80" r="2.2" fill="#15161a"/>
    </g>
    <path d="M240 92 q10 4 12 14 q-8 4 -14 -4 Z" fill="#e6deca" stroke="${CM}" stroke-width="1.4"/>
    <path d="M20 118 L98 108 C112 104 124 108 130 118 C124 128 110 132 98 130 L20 136 Z" fill="#262a30" stroke="${CM}" stroke-width="2"/>
    <path d="M104 112 q16 2 22 6 M104 130 q14 -2 20 -8" stroke="${CM}" stroke-width="1.4" fill="none"/>
    <g fill="${B}" opacity=".85"><circle cx="92" cy="94" r="2"/><circle cx="152" cy="62" r="1.6"/><circle cx="216" cy="58" r="1.8"/><circle cx="244" cy="118" r="1.6"/><circle cx="70" cy="112" r="1.4"/></g>
    <g fill="none" stroke="${B}" stroke-width="1.2" opacity=".8"><ellipse cx="164" cy="120" rx="40" ry="6"/><ellipse cx="164" cy="120" rx="22" ry="3"/></g>
    <rect x="112" y="156" width="96" height="20" rx="3" fill="#e6deca"/>
    <text x="160" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="${R}">만진 손 입에 X</text>
    <text x="20" y="26" font-size="9" fill="${CM}" letter-spacing="1">눈알 촉감함 · 물 묻은 젤리</text>`;

  /* 23 목덜미 스치는 축축한 손 */
  ART[23] = `
    <path d="M40 24H280 M40 24V204 M280 24V204 M40 204H280" stroke="${stem}" stroke-width="1.5"/>
    <path d="M40 24 L74 54 M280 24 L246 54" stroke="${DIM}" stroke-width="1.2"/>
    <g stroke="${CM}" stroke-width="1.4" stroke-dasharray="2 3"><path d="M180 26 V56"/><path d="M204 26 V54"/><path d="M158 26 V56"/></g>
    <g opacity=".82">
      <path d="M172 56 C164 88 184 120 176 152 L190 154 C198 120 180 90 186 56 Z" fill="#cdd6d8"/>
      <path d="M196 54 C206 86 190 118 202 150 L214 148 C204 118 220 88 210 54 Z" fill="#c2cccf"/>
      <path d="M150 56 C142 76 158 94 152 116 L162 118 C168 96 154 78 160 56 Z" fill="#cdd6d8" opacity=".8"/>
    </g>
    <g stroke="#8fa6ad" stroke-width="1" opacity=".75" fill="none"><path d="M170 74 q8 3 15 0M172 92 q8 3 15 0M176 112 q8 3 14 0M178 132 q6 2 10 0M198 72 q8 3 14 0M197 96 q8 3 14 0M198 118 q7 3 12 0M200 136 q6 2 10 0M153 72 q6 2 10 0M154 94 q6 2 9 0"/></g>
    <g fill="${B}"><circle cx="182" cy="160" r="2.4"/><circle cx="190" cy="166" r="1.8"/><circle cx="206" cy="156" r="1.8"/><circle cx="166" cy="164" r="1.6"/><circle cx="154" cy="128" r="1.6"/></g>
    <ellipse cx="150" cy="168" rx="26" ry="32" fill="#0b0c0f" stroke="${CM}" stroke-width="1.8"/>
    <path d="M96 204 C98 186 120 174 150 174 C180 174 202 186 204 204 Z" fill="#0b0c0f" stroke="${CM}" stroke-width="1.8"/>
    <path d="M128 138 C122 118 132 100 150 98 C168 100 178 118 172 138 C166 150 160 146 150 146 C140 146 134 150 128 138 Z" fill="#1c1f25" stroke="${CM}" stroke-width="1.6"/>
    <path d="M156 146 q12 8 24 0" stroke="${B}" stroke-width="2.4" fill="none" opacity=".7"/>
    <path d="M168 134 q8 4 8 14" stroke="${B}" stroke-width="2" fill="none" opacity=".6"/>
    <g transform="translate(70 150)">
      <rect x="-10" y="-8" width="22" height="40" rx="4" fill="#262a30" stroke="${CM}" stroke-width="1.6"/>
      <rect x="-4" y="-22" width="10" height="16" rx="2" fill="#262a30" stroke="${CM}" stroke-width="1.4"/>
      <path d="M10 0 L28 -14 M14 8 L34 0 M12 20 L30 16" stroke="${B}" stroke-width="1" opacity=".5" fill="none"/>
    </g>
    <g fill="${B}" opacity=".6"><circle cx="108" cy="126" r="1.4"/><circle cx="118" cy="110" r="1.2"/><circle cx="100" cy="142" r="1.2"/></g>
    <path d="M230 166 L190 152" stroke="${CM}" stroke-width="1" stroke-dasharray="2 3" fill="none"/>
    <text x="254" y="178" text-anchor="middle" font-size="9" fill="${CM}">목덜미 높이</text>
    <path d="M206 158 l6 10 l4 -10" fill="none" stroke="${CM}" stroke-width="1.2"/>`;

  /* 24 은박지 가짜 칼/도끼 */
  ART[24] = `
    <rect x="14" y="14" width="292" height="192" fill="#131418"/>
    <path d="M18 200H302" stroke="${stem}" stroke-width="1.5"/>
    <ellipse cx="166" cy="200" rx="90" ry="7" fill="#000" opacity=".4"/>
    <path d="M98 198 L154 70" stroke="#8a6a4a" stroke-width="17" stroke-linecap="round"/>
    <path d="M98 198 L154 70" stroke="#a58057" stroke-width="11" stroke-linecap="round"/>
    <path d="M104 184 L150 78" stroke="#cdd3da" stroke-width="13" stroke-linecap="round"/>
    <path d="M104 184 L150 78" stroke="#eef1f4" stroke-width="4" opacity=".55" stroke-linecap="round"/>
    <path d="M146 56 L222 30 C250 44 256 86 240 118 L162 102 Z" fill="#c4c9cf" stroke="#eef0f2" stroke-width="2.2"${S}/>
    <path d="M146 56 L222 30 L214 68 L154 76 Z" fill="#e9ecef" opacity=".8"/>
    <path d="M240 118 L162 102 L186 84 L232 84 Z" fill="#9aa1a9" opacity=".8"/>
    <path d="M222 30 C250 44 256 86 240 118" stroke="#ffffff" stroke-width="3" fill="none" opacity=".9"/>
    <path d="M232 106 C238 92 240 78 236 64" stroke="${R}" stroke-width="7" fill="none" opacity=".85" stroke-linecap="round"/>
    <g fill="${R}"><ellipse cx="226" cy="126" rx="3" ry="5"/><ellipse cx="236" cy="136" rx="2.2" ry="4" opacity=".8"/><ellipse cx="206" cy="120" rx="2.4" ry="4.4" opacity=".8"/></g>
    <g fill="#eef1f4"><path d="M262 40 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z"/><path d="M268 92 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" opacity=".8"/><path d="M120 50 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" opacity=".7"/></g>
    <path d="M54 194 L80 168 L96 194 Z" fill="#8a6a4a" stroke="${CM}" stroke-width="1.6"${S}/>
    <path d="M56 192 l8 -10 l4 10 l6 -6 l2 8" stroke="${DIM}" stroke-width="1" fill="none"/>
    <text x="238" y="196" text-anchor="middle" font-size="8" fill="${CM}">알루미늄 호일</text>`;

  /* 25 갑자기 펼쳐지는 검은 우산 */
  ART[25] = `
    <path d="M18 24H302 M18 24V200" stroke="${stem}" stroke-width="1.5"/>
    <path d="M40 24 C48 70 32 110 44 150 C52 176 40 190 46 200 L18 200 L18 24 Z" fill="#20232a" stroke="${CM}" stroke-width="1.8"/>
    <path d="M30 40 C34 80 24 120 32 160 M38 60 C40 96 32 130 38 176" stroke="#4b505b" stroke-width="1.4" fill="none"/>
    <path d="M58 116 C78 100 96 104 112 128" stroke="${DIM}" stroke-width="2" fill="none" stroke-dasharray="4 4"/>
    <path d="M90 150 Q107 168 124 150 Q141 168 158 150 Q175 168 192 150 Q209 168 226 150 Q244 168 262 150 A86 86 0 0 0 90 150 Z" fill="#2f323a" stroke="${CM}" stroke-width="2.4"${S}/>
    <g stroke="${CM}" stroke-width="1.5" fill="none"><path d="M176 64 L124 150 M176 64 L158 150 M176 64 L192 150 M176 64 L226 150 M176 64 L90 146 M176 64 L262 146"/></g>
    <rect x="172" y="52" width="8" height="16" rx="2" fill="${CM}"/>
    <path d="M176 64 V188 Q176 200 164 198" stroke="${CM}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="176" cy="176" rx="14" ry="11" fill="#d6c584" stroke="${C}" stroke-width="1.8"/>
    <path d="M168 172 v9 M174 170 v11 M180 171 v10 M185 174 v7" stroke="#a8935a" stroke-width="1.4"/>
    <g stroke="${R2}" stroke-width="2" fill="none" opacity=".85"><path d="M62 92 l-16 -10 M70 74 l-12 -16 M84 60 l-6 -18 M96 44 l0 -16"/></g>
    <text x="54" y="86" font-size="22" font-weight="800" fill="${R2}" transform="rotate(-8 54 86)">팍!</text>
    <g fill="none" stroke="${CM}" stroke-width="1.2" opacity=".5"><path d="M270 128 q8 -4 14 -10 M272 140 q10 0 18 -2"/></g>`;

  /* 26 알림/종 함정 */
  ART[26] = `
    <rect x="196" y="26" width="106" height="178" fill="#1d2025" stroke="${CM}" stroke-width="2.2"/>
    <circle cx="218" cy="100" r="7" fill="${BG}" stroke="${CM}" stroke-width="2"/>
    <path d="M218 100H246" stroke="${C}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M36 26 C44 70 28 110 40 150 C48 176 36 190 42 204 L14 204 L14 26 Z" fill="#20232a" stroke="${CM}" stroke-width="1.8"/>
    <path d="M26 44 C30 84 20 124 28 164 M34 64 C36 100 28 134 34 180" stroke="#4b505b" stroke-width="1.4" fill="none"/>
    <path d="M246 100 C212 132 170 164 104 172" stroke="${C}" stroke-width="1.4" fill="none"/>
    <path d="M156 100 V116 M182 112 V132 M128 122 V140" stroke="${C}" stroke-width="1.2" fill="none" stroke-dasharray="2 2"/>
    <g>
      <rect x="142" y="114" width="26" height="36" rx="5" fill="#565c66" stroke="${CM}" stroke-width="1.8"/>
      <ellipse cx="155" cy="114" rx="13" ry="4" fill="#2a2e35" stroke="${CM}" stroke-width="1.4"/>
      <path d="M148 124 v18 M155 122 v22 M162 124 v16" stroke="#7a808b" stroke-width="1" opacity=".8"/>
      <rect x="170" y="130" width="24" height="32" rx="5" fill="#4b5059" stroke="${CM}" stroke-width="1.8" transform="rotate(-14 182 146)"/>
      <ellipse cx="182" cy="131" rx="12" ry="4" fill="#2a2e35" stroke="${CM}" stroke-width="1.4" transform="rotate(-14 182 131)"/>
    </g>
    <g transform="rotate(14 128 152)">
      <rect x="122" y="136" width="12" height="56" rx="5" fill="#9aa1a9" stroke="${CM}" stroke-width="1.5"/>
      <ellipse cx="128" cy="132" rx="9" ry="13" fill="#c4c9cf" stroke="${CM}" stroke-width="1.5"/>
    </g>
    <g stroke="${R2}" stroke-width="2" fill="none" opacity=".85"><path d="M138 120 q-6 -8 -2 -16 M162 104 q2 -10 10 -12 M196 122 q10 -4 12 -12 M172 156 q6 8 2 16"/></g>
    <g fill="none" stroke="${CM}" stroke-width="2" stroke-linecap="round">
      <path d="M46 176 L66 164 L76 182 L98 170 L104 186 L74 196 Z" fill="#262a30"/>
      <path d="M52 182 L62 174 M86 178 L96 174"/>
    </g>
    <path d="M104 172 q10 -8 18 0" stroke="${R2}" stroke-width="1.6" fill="none"/>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>`;

  /* 27 굴러가는 페트병 (TOP 5) */
  ART[27] = `
    <rect x="14" y="14" width="292" height="192" fill="#121317"/>
    <path d="M18 150H302 M18 206H302" stroke="${stem}" stroke-width="1.5"/>
    <path d="M100 150 L220 150 L300 206 L20 206 Z" fill="#1b1d22" opacity=".7"/>
    <ellipse cx="170" cy="188" rx="82" ry="9" fill="#000" opacity=".45"/>
    <g fill="none" stroke="${CM}" stroke-width="1.5">
      <path d="M112 196 Q170 208 236 194" stroke-dasharray="4 4" opacity=".5"/>
    </g>
    <g transform="rotate(-4 170 162)">
      <path d="M112 136 H210 C226 136 232 146 244 150 L254 150 V174 L244 174 C232 178 226 188 210 188 H112 Q104 180 104 162 Q104 144 112 136 Z" fill="#2a3138" stroke="${CM}" stroke-width="2.2"${S}/>
      <rect x="252" y="148" width="14" height="28" rx="4" fill="${D}" stroke="${CM}" stroke-width="1.8"/>
      <path d="M112 142 Q106 162 112 182" stroke="${CM}" stroke-width="1.2" fill="none" opacity=".5"/>
      <path d="M128 140 V184 M150 138 V186 M180 138 V186 M206 140 V184" stroke="${CM}" stroke-width="1" opacity=".25"/>
      <g>
        <circle cx="132" cy="170" r="7" fill="${Y}" stroke="#8a6a2a" stroke-width="1.2"/><circle cx="132" cy="170" r="3.4" fill="none" stroke="#8a6a2a" stroke-width="1"/>
        <circle cx="150" cy="176" r="7" fill="${Y}" stroke="#8a6a2a" stroke-width="1.2"/><circle cx="150" cy="176" r="3.4" fill="none" stroke="#8a6a2a" stroke-width="1"/>
        <circle cx="168" cy="166" r="6.4" fill="${Y}" stroke="#8a6a2a" stroke-width="1.2"/><circle cx="168" cy="166" r="3" fill="none" stroke="#8a6a2a" stroke-width="1"/>
        <circle cx="198" cy="176" r="6" fill="${B}"/><circle cx="195" cy="173" r="2" fill="#fff" opacity=".8"/>
        <circle cx="214" cy="160" r="6" fill="#d6c584"/><circle cx="211" cy="157" r="2" fill="#fff" opacity=".8"/>
        <circle cx="190" cy="152" r="5" fill="${R2}"/><circle cx="188" cy="150" r="1.6" fill="#fff" opacity=".8"/>
      </g>
    </g>
    <g stroke="${CM}" stroke-width="1.4" fill="none" opacity=".55"><path d="M88 148 q-10 14 0 28 M78 142 q-16 20 0 40"/></g>
    <g transform="translate(26 180)">
      <path d="M4 20 L40 4 Q60 0 70 12 Q62 22 42 24 L16 30 Z" fill="#262a30" stroke="${CM}" stroke-width="2"/>
      <path d="M16 28 L16 38 M40 24 L42 36" stroke="${CM}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M42 10 q12 2 22 -4" stroke="${CM}" stroke-width="1.2" fill="none"/>
    </g>
    <g stroke="${R2}" stroke-width="1.6" fill="none" opacity=".8"><path d="M272 136 q10 2 14 10 M270 152 q12 0 18 6 M268 122 q8 2 12 8"/></g>
    <text x="302" y="116" text-anchor="end" font-size="11" font-weight="700" fill="${CM}">드르륵</text>`;

  /* 28 밟으면 놀라는 풍선 */
  ART[28] = `
    <path d="M14 36V170 M14 170H302" stroke="${stem}" stroke-width="1.5"/>
    <path d="M270 36V170" stroke="${CM}" stroke-width="1.8" opacity=".5"/>
    <ellipse cx="196" cy="170" rx="120" ry="7" fill="#000" opacity=".35"/>
    <g>
      <path d="M104 92 C76 92 66 120 72 144 C78 162 94 166 104 166 C114 166 130 162 136 144 C142 120 132 92 104 92 Z" fill="${R}" stroke="${R2}" stroke-width="2"/>
      <path d="M84 112 C80 122 80 134 84 144" stroke="#fff" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/>
      <path d="M100 166 L108 166 L104 175 Z" fill="${R}"/>
      <path d="M104 175 C98 184 110 190 104 200" stroke="${CM}" stroke-width="1.4" fill="none"/>
    </g>
    <g>
      <path d="M204 104 C180 104 172 128 177 148 C182 164 196 168 204 168 C212 168 226 164 231 148 C236 128 228 104 204 104 Z" fill="#ded5c2" stroke="${C}" stroke-width="1.8"/>
      <path d="M188 122 C184 132 184 142 188 150" stroke="#fff" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
      <path d="M200 168 L208 168 L204 176 Z" fill="#ded5c2"/>
      <path d="M204 176 C210 184 198 190 204 200" stroke="${CM}" stroke-width="1.4" fill="none"/>
    </g>
    <g transform="translate(18 176)">
      <path d="M6 22 L38 8 Q58 2 72 14 Q64 26 42 28 L14 34 Z" fill="#262a30" stroke="${CM}" stroke-width="2.2"/>
      <path d="M18 32 L18 42 M42 28 L44 40" stroke="${CM}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M40 14 q14 0 26 -6" stroke="${CM}" stroke-width="1.2" fill="none"/>
    </g>
    <g stroke="${R2}" stroke-width="2" fill="none" opacity=".85"><path d="M64 182 l-12 4 M70 194 l-10 10 M82 164 l-8 2"/></g>
    <g transform="translate(268 78)">
      <path d="M0 -28 L8 -8 L28 0 L8 8 L0 28 L-8 8 L-28 0 L-8 -8 Z" fill="${R2}" opacity=".85"/>
      <g fill="${R2}"><path d="M-34 -24 l-12 -8 l6 14 Z"/><path d="M34 -22 l12 -10 l-4 15 Z"/><path d="M-34 20 l-12 10 l14 -4 Z"/><path d="M32 24 l14 8 l-12 -2 Z"/></g>
      <text x="0" y="5" text-anchor="middle" font-size="15" font-weight="800" fill="#15161a">빵!</text>
    </g>`;

  /* 29 반만 가린 거울/유리 */
  ART[29] = `
    <rect x="86" y="18" width="148" height="184" fill="#0f1115" stroke="${CM}" stroke-width="3"/>
    <rect x="160" y="26" width="68" height="168" fill="#a9b6bb"/>
    <path d="M168 194 L216 26 M188 194 L226 44 M204 194 L232 60" stroke="#e6eef0" stroke-width="6" opacity=".35"/>
    <rect x="92" y="26" width="68" height="168" fill="${D}" stroke="${CM}" stroke-width="1.6"/>
    <g stroke="#4d525c" stroke-width="1.2" fill="none"><path d="M98 48 q18 14 8 40 q-8 18 12 34 M148 40 q-16 20 2 44 q12 18 -4 40 M120 30 v160 M140 30 v160"/></g>
    <g fill="${Y}" opacity=".9"><rect x="148" y="24" width="24" height="8" rx="2"/><rect x="148" y="188" width="24" height="8" rx="2"/></g>
    <g>
      <path d="M176 194 C178 170 188 156 200 152 C214 156 224 172 226 194 Z" fill="#22262c"/>
      <ellipse cx="200" cy="116" rx="20" ry="26" fill="#ded5c2"/>
      <ellipse cx="192" cy="112" rx="4.4" ry="6" fill="#15161a"/><ellipse cx="209" cy="112" rx="4.4" ry="6" fill="#15161a"/>
      <ellipse cx="200" cy="130" rx="6" ry="8" fill="#15161a"/>
      <ellipse cx="200" cy="131" rx="3" ry="4.4" fill="${R}"/>
      <g stroke="#18191d" stroke-width="3" fill="none" stroke-linecap="round"><path d="M180 100 C182 82 192 76 200 76 C210 76 220 86 222 102"/><path d="M178 108 C176 124 180 138 186 148 M222 108 C224 124 220 138 214 148"/></g>
      <path d="M164 148 q10 -8 18 -2 q-2 10 -12 10 q-8 -2 -6 -8 Z" fill="#ded5c2" stroke="#b3aa96" stroke-width="1.2"/>
    </g>
    <g fill="none" stroke="${CM}" stroke-width="1.6"><path d="M170 40 l6 6 M176 40 l-6 6"/></g>
    <g transform="translate(30 158)">
      <rect x="0" y="0" width="40" height="22" rx="5" fill="#24272d" stroke="${CM}" stroke-width="1.6"/>
      <circle cx="38" cy="11" r="4" fill="${Y}"/>
      <polygon points="42,4 90,-12 90,36 42,18" fill="${Y}" opacity=".12"/>
    </g>
    <text x="160" y="214" text-anchor="middle" font-size="8" fill="${CM}">손전등으로 거울을 비춰 보게</text>`;

  /* 30 거꾸로 매단 신발·교복 */
  ART[30] = `
    <path d="M18 22H302" stroke="${CM}" stroke-width="2"/>
    <g stroke="${DIM}" stroke-width="1.2" opacity=".6"><path d="M30 22l-6 -8M52 22l-6 -8M74 22l-6 -8M96 22l-6 -8M118 22l-6 -8M140 22l-6 -8M162 22l-6 -8M184 22l-6 -8M206 22l-6 -8M228 22l-6 -8M250 22l-6 -8M272 22l-6 -8"/></g>
    <path d="M18 206H302" stroke="${stem}" stroke-width="1.5"/>
    <path d="M58 22 V104" stroke="${C}" stroke-width="1.4" stroke-dasharray="2 3"/>
    <g transform="translate(56 116) rotate(180)">
      <path d="M-26 -10 H10 C24 -10 32 -3 40 4 L50 10 C54 14 52 19 46 19 H-26 Q-32 13 -32 4 Q-32 -6 -26 -10 Z" fill="#c9d2d6" stroke="${CM}" stroke-width="2"${S}/>
      <path d="M-28 19 H48" stroke="${C}" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M-24 19 V24 M-8 19 V24 M8 19 V24 M26 19 V24 M42 19 V22" stroke="${DIM}" stroke-width="1.4"/>
      <path d="M-18 -5 q16 4 32 0 M-14 1 q14 4 28 0" stroke="#8b969b" stroke-width="1.4" fill="none"/>
    </g>
    <g stroke="${C}" stroke-width="1.4" fill="none" stroke-linecap="round"><path d="M52 132 q-8 16 2 32 M60 134 q8 14 0 30 M68 132 q6 12 4 24"/></g>
    <path d="M143 22 V68" stroke="${C}" stroke-width="1.4" stroke-dasharray="2 3"/>
    <g transform="translate(158 152) rotate(170)">
      <path d="M0 -6 a6 6 0 1 1 -7 -6" fill="none" stroke="${CM}" stroke-width="2"/>
      <path d="M-30 10 L0 0 L30 10 L34 26 L22 30 L24 86 L-24 86 L-22 30 L-34 26 Z" fill="#3a3f47" stroke="${CM}" stroke-width="2"${S}/>
      <path d="M-30 12 L-46 36 L-40 80 L-24 76 L-24 30" fill="#2f333a" stroke="${CM}" stroke-width="1.8"${S}/>
      <path d="M30 12 L46 36 L40 80 L24 76 L24 30" fill="#2f333a" stroke="${CM}" stroke-width="1.8"${S}/>
      <path d="M-12 6 L0 22 L12 6 M0 22 V86" stroke="${DIM}" stroke-width="1.4" fill="none"/>
      <g fill="${CM}"><circle cx="0" cy="34" r="2"/><circle cx="0" cy="46" r="2"/><circle cx="0" cy="58" r="2"/><circle cx="0" cy="70" r="2"/></g>
      <path d="M-14 40 H14 V56 H-14 Z" fill="none" stroke="${DIM}" stroke-width="1.4"/>
    </g>
    <path d="M204 118 H304 M212 118 V206 M298 118 V206" stroke="${CM}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <g transform="translate(256 150)">
      <path d="M-28 0 H28 C32 0 34 4 34 10 V32 C34 38 30 40 24 40 H-24 C-30 40 -34 38 -34 32 V10 C-34 4 -30 0 -28 0 Z" fill="#5a4636" stroke="${CM}" stroke-width="2"${S}/>
      <path d="M-16 0 q0 -14 16 -14 q16 0 16 14" stroke="${CM}" stroke-width="3" fill="none"/>
      <path d="M-12 22 H12" stroke="${DIM}" stroke-width="2" stroke-linecap="round"/>
      <path d="M-4 40 l4 13 l6 -11 l6 11 l4 -13" stroke="#101114" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>
    <g stroke="#1c1f25" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M248 192 q-4 10 -10 14 M256 192 q0 10 -2 16 M264 192 q4 10 8 14"/></g>`;

  const LABELS = {
    1: '천장에 매달린 검정 봉투 귀신 도면', 2: '페트병 위 흰 비닐 귀신과 선풍기 도면', 3: '옷걸이에 걸린 머리 없는 사람 도면',
    4: '구석 의자에 쭈그린 귀신 도면', 5: '문틈에서 삐져나온 고무장갑 손 도면', 6: '신문지를 채운 잘린 팔·다리 도면',
    7: '청테이프로 감은 비닐 시체 더미 도면', 8: '검정 종이컵에 뚫린 빛나는 두 눈 도면', 9: '벽 틈에서 나온 풍선 얼굴 도면',
    10: '사물함 모서리 뒤 실루엣 도면', 11: '빨간 물감을 튕긴 비닐창 도면', 12: '검정 봉투를 찢어 만든 머리카락 커튼 도면',
    13: '전지에 찍은 피 손바닥과 끌린 자국 도면', 14: '문손잡이에 감은 피 묻은 붕대 도면', 15: '통로에 친 보이지 않는 낚싯줄 거미줄 도면',
    16: '택배 박스로 만든 묘비와 경고판 도면', 17: '간장 물을 채운 표본병 도면', 18: '벽에 붙인 광기 낙서 A4 도배 도면',
    19: '빨간 셀로판지를 감은 손전등 조명 도면', 20: '종이 손을 오려 벽에 비춘 그림자 손바닥 도면', 21: '손 구멍이 있는 미스터리 촉감 박스 도면',
    22: '젤리와 포도가 든 눈알 촉감함 도면', 23: '천장에 매단 축축한 키친타월 띠와 목덜미 도면', 24: '호일을 감싼 가짜 도끼 도면',
    25: '모서리 뒤에서 펼쳐지는 검은 우산 도면', 26: '문 뒤에 매단 캔·숟가락 함정 도면', 27: '동전과 구슬이 든 굴러가는 페트병 도면',
    28: '어두운 통로 바닥의 풍선과 터지는 풍선 도면', 29: '반을 검정 봉투로 가린 거울에 비친 얼굴 도면', 30: '거꾸로 매단 실내화와 가방·교복 도면'
  };

  window.PROP_DIAGRAMS = {};
  for (let i = 1; i <= 30; i++) window.PROP_DIAGRAMS[i] = wrap(LABELS[i], ART[i]);
})();
