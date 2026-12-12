<script lang="ts">
  import { go } from '../../lib/router.svelte';
  import Header from '../components/Header.svelte';
  import ThemeGrid from '../components/ThemeGrid.svelte';
</script>

<main class="screen">
  <Header step={1} onback={() => go('start')} />
  <div class="content">
    <div>
      <h1 class="display title">Wählt eure Welt</h1>
      <p class="subtitle">Ändert Look, Begriffe und Rollennamen.</p>
    </div>
    <ThemeGrid />
  </div>
  <div class="footer">
    <button class="btn btn-primary" onclick={() => go('players')}>Weiter</button>
  </div>
</main>
