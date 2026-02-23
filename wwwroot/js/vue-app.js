// Waits for #vue-root to exist, then mounts a simple Vue 3 widget.
// This is robust against Blazor rendering timing.
(function () {
  let attemptCount = 0;
  const maxAttempts = 100; // Give it up to 20 seconds (200ms * 100)

  function createAndMount() {
    attemptCount++;

    // Ensure Vue is available
    if (typeof Vue === "undefined" || !Vue.createApp) {
      console.log(`[vue-app] Attempt ${attemptCount}: Waiting for Vue library...`);
      if (attemptCount < maxAttempts) {
        setTimeout(createAndMount, 100);
      } else {
        console.error('[vue-app] Vue library failed to load after max attempts');
      }
      return;
    }

    const el = document.getElementById("vue-root");
    if (!el) {
      // Mount node not present yet — retry.
      console.log(`[vue-app] Attempt ${attemptCount}: Vue-root element not found yet. Retrying...`);
      if (attemptCount < maxAttempts) {
        setTimeout(createAndMount, 200);
      } else {
        console.error('[vue-app] vue-root element never found after max attempts. Check Home.razor has <div id="vue-root"></div>');
      }
      return;
    }

    console.log(`[vue-app] Attempt ${attemptCount}: Vue ready and vue-root found! Mounting...`);

    const { createApp } = Vue;

    const App = {
      data() {
        return { message: "Hello from Vue" };
      },
      template: `<div class="vue-widget">
                   <p>{{ message }}</p>
                   <button @click="emitToBlazor">Notify Blazor</button>
                 </div>`,
      methods: {
        emitToBlazor() {
          console.log('[vue-app] Button clicked, emitting message:', this.message);
          if (window.onVueNotify) window.onVueNotify(this.message);
          // Dispatch a browser event so Blazor-side debug UI can pick it up
          try {
            window.dispatchEvent(new CustomEvent('vue:message', { detail: this.message }));
          } catch (e) { /* ignore */ }
        }
      }
    };

    try {
      const vm = createApp(App).mount(el);
      console.log('[vue-app] Vue app successfully mounted!');

      // Expose helpers so Blazor can call JS functions
      window.updateVueMessage = (text) => {
        console.log('[vue-app] updateVueMessage called with:', text);
        try { vm.message = text; } catch (e) { }
        if (window.vueDebug) {
          window.vueDebug.lastMessage = text;
        }
        try {
          window.dispatchEvent(new CustomEvent('vue:message', { detail: text }));
        } catch (e) { }
      };

      // Provide a small debug object that Blazor code can call
      window.vueDebug = {
        isMounted: true,
        lastMessage: null,
        ping: function () { 
          console.log('[vue-app] Ping called from Blazor');
          return Promise.resolve(true); 
        }
      };

      // Notify host that Vue is mounted
      try {
        window.dispatchEvent(new CustomEvent('vue:status', { detail: { status: 'mounted' } }));
      } catch (e) { }
    } catch (error) {
      console.error('[vue-app] Error during mount:', error);
    }
  }

  console.log('[vue-app] Script loaded, starting mount detection...');
  // Start the mount attempt loop
  createAndMount();
})();
