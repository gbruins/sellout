<script setup lang="ts">
import { useId } from 'vue'

// A racing (checkered) flag in the lucide style: lucide's `flag` outline, 2px round strokes on
// a 24 grid, with alternate 4px squares filled and clipped to the cloth. Lucide has no
// checkered flag. Decorative: callers hide it from assistive tech.
const clipId = `checkered-flag-${useId()}`

const cloth = 'M4 15a6 6 0 0 1 4-1c3 0 5 2 8 2a6 6 0 0 0 3.6-1.2A1 1 0 0 0 20 14V4a1 1 0 0 0-1.6-.8Q17.333 4 15.333 4C13 4 11 2 8 2a6 6 0 0 0-3.6 1.2A1 1 0 0 0 4 4z'
const squares = [[4, 2], [12, 2], [8, 6], [16, 6], [4, 10], [12, 10]] as const
</script>

<template>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
        <defs>
            <clipPath :id="clipId"><path :d="cloth" /></clipPath>
        </defs>
        <g :clip-path="`url(#${clipId})`" fill="currentColor" stroke="none">
            <rect v-for="[x, y] in squares" :key="`${x}-${y}`" :x="x" :y="y" width="4" height="4" />
        </g>
        <path :d="cloth" />
        <path d="M4 22V15" />
    </svg>
</template>
