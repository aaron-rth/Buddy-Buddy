<script lang="ts">
  import { store } from '../../lib/store.svelte';
  import { THEMES } from '../../themes';
  import Icon from '../icons/Icon.svelte';
  let { compact = false, onpick }: { compact?: boolean; onpick?: (id: string) => void } = $props();
</script>

<div class="grid" class:compact>
  {#each THEMES as t (t.id)}
    {@const sel = store.config.themeId === t.id}
    <button
      class="tile"
      class:sel
      aria-pressed={sel}
      onclick={() => {
        store.config.themeId = t.id;
        onpick?.(t.id);
      }}
      style="--t-bg:{t.palette.bg};--t-primary:{t.palette.primary};--t-text:{t.palette.text};--t-muted:{t.palette.muted};--t-font:{t.fonts.display};--t-radius:{Math.round(t.radius * 1.4)}px"
    >
      <span class="scene" aria-hidden="true"><t.Scene /></span>
      <span class="shade" aria-hidden="true"></span>
      {#if sel}<span class="check" aria-hidden="true"><Icon name="check" size={18} /></span>{/if}
      <span class="info">
        <span class="genre">{t.genre}</span>
        <span class="name">{t.name}</span>
        <span class="vs"><Icon name={t.roles.imposter?.icon ?? 'dagger'} size={15} /> {t.terms.imposters}</span>
      </span>
    </button>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .tile {
    position: relative;
    aspect-ratio: 3 / 4;
    border-radius: var(--t-radius);
    overflow: hidden;
    border: 2px solid transparent;
    background: var(--t-bg);
    padding: 0;
    text-align: left;
    transition: transform 0.2s var(--ease), border-color 0.2s, box-shadow 0.2s;
  }
  .tile:active { transform: scale(0.97); }
  .tile.sel { border-color: var(--t-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--t-primary) 30%, transparent), 0 10px 30px rgba(0, 0, 0, 0.5); }
  .scene { position: absolute; inset: 0; }
  .scene :global(svg) { width: 100%; height: 100%; }
  .shade { position: absolute; inset: 0; background: linear-gradient(to top, var(--t-bg) 8%, transparent 60%); }
  .check {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--t-primary);
    color: var(--t-bg);
    font-weight: 800;
  }
  .info { position: absolute; left: 12px; right: 12px; bottom: 12px; display: flex; flex-direction: column; gap: 2px; }
  .genre { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--t-muted); font-weight: 600; }
  .name { font-family: var(--t-font); font-size: 1.35rem; font-weight: 800; line-height: 1.1; color: var(--t-text); }
  .vs { font-size: 0.8rem; color: var(--t-muted); display: flex; align-items: center; gap: 5px; }
  .check :global(svg) { stroke-width: 2.4; }
  .compact { grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .compact .tile { aspect-ratio: 3 / 4; }
  .compact .info { left: 8px; right: 8px; bottom: 8px; }
  .compact .name { font-size: 0.78rem; overflow-wrap: anywhere; hyphens: auto; }
  .compact .genre, .compact .vs { display: none; }
  .compact .check { top: 6px; right: 6px; width: 24px; height: 24px; }
</style>
