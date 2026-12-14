// The engine that makes a PDF from LaTeX, on the computer Alpha is on (files/latex.ts).
// its pinned build for each computer, with its checksum, as its releases page gives them
const BUILDS: Record<string, { name: string; sha256: string }> = {
  'linux-arm64': {
    name: 'aarch64-unknown-linux-musl.tar.gz',
    sha256: 'b10954a95404f3ab2328d2fa59a5ebab8e657f893fab096f98be8db7c0c979b8',
  },
  'linux-x64': {
    name: 'x86_64-unknown-linux-musl.tar.gz',
    sha256: '8533d07f9ccbd7a65824b9e0459041bca34af1eb33daba48f59215593753a3b7',
  },
  'darwin-arm64': {
    name: 'aarch64-apple-darwin.tar.gz',
    sha256: 'a3f1cac7c5678f01661a92212f58480ae3b0634115d880dbc59e2953ded45667',
  },
  'darwin-x64': {
    name: 'x86_64-apple-darwin.tar.gz',
    sha256: '7c90ef5b6ddb1eb1937e4337add5237b79338e4b9676459fa91187d24d6cdf80',
  },
}

export const latexBuild = () => BUILDS[`${process.platform}-${process.arch}`]

// On a Mac the engine checks its site's certificate by asking the system, which the sandbox keeps from
// every child: this one alone may ask it, and still reaches only the site its packages come from.
export const mayCheckCertificates = (wrapped: string): string =>
  process.platform === 'darwin'
    ? wrapped.replace(
        '(version 1)',
        '(version 1) (allow mach-lookup (global-name "com.apple.trustd.agent"))',
      )
    : wrapped
