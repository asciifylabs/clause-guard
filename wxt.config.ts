import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser }) => ({
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: [
      'activeTab',
      'storage',
      ...(browser !== 'firefox' ? ['offscreen'] : []),
    ],
    action: {},
    web_accessible_resources: [
      {
        resources: ['wasm/*'],
        matches: ['<all_urls>'],
      },
    ],
  }),
});
