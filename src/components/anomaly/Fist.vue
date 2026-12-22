<script setup lang="ts">
/**
 * Le signe de ralliement de la Résistance Shlag : un poing levé, dessiné à plat
 * comme une affiche sérigraphiée. `--fist` et `--fist-shade` changent sa couleur.
 */
const ARM = 'M36 92 C28 128 32 166 58 194 C68 206 72 214 72 226 C72 262 58 292 50 338 H176 C172 292 160 256 160 226 C161 210 168 198 178 184 C194 160 196 128 190 88 Z'
/** De l'index à l'auriculaire. */
const FINGERS = [
  'M 34 84 C 32 66 40 56 56 55 C 72 53 80 62 80 75 L 81 118 C 81 130 72 136 59 136 C 45 136 36 130 35 118 Z',
  'M 80 72 C 79 56 87 46 103 45 C 119 44 126 55 126 68 L 125 120 C 125 132 116 138 103 138 C 90 138 82 132 81 120 Z',
  'M 126 72 C 126 58 134 49 148 50 C 162 51 168 61 167 74 L 164 120 C 163 131 155 136 143 135 C 131 135 125 129 125 118 Z',
  'M 167 81 C 168 69 175 62 187 63 C 199 65 203 74 201 86 L 196 118 C 194 128 187 132 177 131 C 167 129 163 124 164 115 Z',
]
const THUMB = 'M36 126 C40 112 54 108 72 114 L122 128 C140 133 146 146 141 158 C136 170 124 173 108 168 L86 162 C82 178 74 190 60 196 C42 178 32 152 36 126 Z'
const SHAPES = [ARM, ...FINGERS, THUMB]
/** Ombres en aplat, lumière venue de la gauche. */
const SHADES = [
  'M138 220 H157 C157 252 168 290 172 335 H140 C146 292 142 250 138 220 Z',
  'M192 128 C191 156 182 174 172 187 C164 198 158 206 157 222 H132 C138 196 158 184 164 160 C168 146 176 138 192 128 Z',
  'M 66 69 C 74 80 72 106 68 123 C 67 129 62 132 57 133 C 70 135 77 129 77 118 L 76 75 C 76 69 72 66 66 69 Z',
  'M 112 61 C 119 72 117 102 113 123 C 112 129 107 134 102 135 C 115 135 121 130 121 120 L 122 68 C 122 61 118 56 112 61 Z',
  'M 154 65 C 160 75 157 103 153 121 C 152 128 147 132 142 132 C 153 134 159 129 160 119 L 163 74 C 163 66 159 61 154 65 Z',
  'M 190 77 C 194 86 190 105 187 117 C 185 123 181 128 176 128 C 185 129 191 125 192 118 L 197 86 C 198 80 195 75 190 77 Z',
]
const THUMB_SHADE = 'M137 146 C133 158 122 160 108 156 L84 149 C82 168 74 180 60 191 C74 186 80 174 83 157 L109 164 C124 168 134 166 138 157 C139 153 139 149 137 146 Z'
const SHINE = 'M 45 74 C 46 68 49 64 54 63 M 91 65 C 92 58 95 55 101 54 M 136 66 C 137 61 140 59 145 58 M 176 78 C 177 74 179 72 183 72 M46 130 C49 122 56 120 66 122 M71 262 C69 278 66 292 63 306'
</script>

<template>
  <svg viewBox="16 34 204 304" aria-hidden="true" focusable="false">
    <g fill="#f4f1ea" stroke="#f4f1ea" stroke-width="20" stroke-linejoin="round">
      <path v-for="d in SHAPES" :key="d" :d="d" />
    </g>
    <g class="skin">
      <path v-for="d in [ARM, ...FINGERS]" :key="d" :d="d" />
    </g>
    <path v-for="d in SHADES" :key="d" class="shade" :d="d" />
    <path class="skin" :d="THUMB" />
    <path class="shade" :d="THUMB_SHADE" />
    <path fill="none" stroke="#ffffffcc" stroke-width="6" stroke-linecap="round" :d="SHINE" />
    <!-- bracelet de la Résistance -->
    <path fill="#ffd23f" stroke="#0b0a10" stroke-width="7" stroke-linejoin="round" d="M69 222 C98 232 134 232 161 222 L163 246 C134 257 96 257 66 246 Z" />
    <path fill="#0b0a10" d="M115 232 l3.6 6 7 .8 -5 4.8 1.2 6.8 -6.8 -3.2 -6.8 3.2 1.2 -6.8 -5 -4.8 7 -.8 Z" />
  </svg>
</template>

<style scoped>
.skin {
  fill: var(--fist, #2fd597);
  stroke: #0b0a10;
  stroke-width: 7;
  stroke-linejoin: round;
}
.shade {
  fill: var(--fist-shade, #168a60);
}
</style>
