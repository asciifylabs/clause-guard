import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: ['activeTab', 'offscreen'],
    action: {},
  },
});
