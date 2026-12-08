import nextVitals from 'eslint-config-next/core-web-vitals'

const config = [
  ...nextVitals,
  {
    rules: {
      // Advisory React Compiler rules: existing fetch-on-mount effects are
      // intentional. Keep them visible as warnings rather than build blockers.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
  { ignores: ['.next/**', 'out/**', 'node_modules/**', 'firebase/functions/**', 'next-env.d.ts'] },
]

export default config
