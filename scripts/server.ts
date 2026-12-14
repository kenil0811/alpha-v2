// A hosted Alpha, from this Mac. Run with `pnpm server <what>`:
//   setup <address> <owner's name> [public address]    make a Linux machine into an Alpha server
//   package                                            a signed release of what is here now
//   update <address>                                   send that release; the server takes it now
//   pc                                                 a release made now, as one small file a PC's
//                                                      Alpha takes from Update from a file… (its menu)
//   link <address>                                     open the owner's one-time link in the browser
//   address <address> [public]                         bring up Tailscale: an https address on the owner's own
//                                                      devices only, or with public, open to the internet (Funnel)
//   address <address> domain <name>                    the Alpha at its own domain, with a certificate; the
//                                                      domain points at the machine's fixed IP first
//   bridge <address>                                   put Alpha Bridge's signed files (pnpm bridge mac,
//                                                      windows) where the Alpha hands them out and updates from
//   room <address>                                     the memory each Alpha on the machine may take, so one
//                                                      that runs out stops nothing but its own work
//   spaces <address> init <https address> | add [host] <email> <name> | link <space> [forgot]
//          | open <space>   their link, opened in this computer's browser and never shown
//          | remove <space> | list
//          | template <pack> … | update           an Alpha for several people who share nothing, each with
//                                                      a space of their own behind one front door
//                                                      (docs/rules.md, A9; release/server/spaces.mjs)
//   plugins <address> [<plugin> …]                     the plugins that Alpha loads (alpha.yaml's plugins
//                                                      line, rules P1); none named switches them all off
// Each takes as <name> for a named Alpha beside the first one (as avilo): its own system user,
// data, sealed secrets, service, port, release and address. On Tailscale a named Alpha is private,
// at the machine's address and its own port, or with public, open to the internet on 8443.
// <address> is what ssh reaches the machine by. Nothing here prints a secret or a one-time link.
import { execFileSync, spawn } from 'node:child_process'
import { createPrivateKey, sign } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, '.data', 'release')
const KEY = join(homedir(), '.ssh', 'alpha-server')
const SSH = ['-i', KEY, '-o', 'StrictHostKeyChecking=accept-new']
const SERVER_FILES = join(ROOT, 'release', 'server')
const LEFT_OUT = /^(docs\/|mac\/|desktop\/|\.data\/|\.github\/)/

// a Mac's tar would otherwise add a ._ file beside every file with extended attributes
process.env.COPYFILE_DISABLE = '1'

const run = (cmd: string, args: string[]) =>
  execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' })
const out = (cmd: string, args: string[]) =>
  execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8' }).trim()
const remote = (host: string, command: string) => run('ssh', [...SSH, host, command])
const put = (host: string, files: string[], to: string) =>
  run('scp', ['-q', ...SSH, ...files, `${host}:${to}`])

// Tailscale's approvals are links for its owner: opened in their browser here, never printed.
const APPROVAL = /https:\/\/login\.tailscale\.com\/\S+(?=\s)/g
function tailscale(host: string, command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('ssh', [...SSH, host, command])
    let said = ''
    const opened = new Set<string>()
    const read = (chunk: Buffer) => {
      said += chunk.toString('utf8')
      for (const [link] of said.matchAll(APPROVAL)) {
        if (opened.has(link)) continue
        opened.add(link)
        run('open', [link])
        console.log('Opened Tailscale in your browser. Approve it there.')
      }
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(said.replace(APPROVAL, '(a link)').trim()))
    })
  })
}

function signingKey(): string {
  const b64 = out('security', [
    'find-generic-password',
    '-s',
    'Alpha signing key',
    '-a',
    'alpha',
    '-w',
  ])
  return Buffer.from(b64, 'base64').toString('utf8')
}

function latest(): string {
  return readFileSync(join(OUT, 'alpha-server-latest'), 'utf8').trim()
}

function packageIt(): void {
  run('pnpm', ['--filter', '@alpha/window', 'build'])
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  const name = `alpha-server-${stamp}-${out('git', ['rev-parse', '--short', 'HEAD'])}`
  const files = out('git', ['ls-files', '-c', '-o', '--exclude-standard'])
    .split('\n')
    .filter((f) => f && !LEFT_OUT.test(f))
  const list = join(mkdtempSync(join(tmpdir(), 'alpha-server-')), 'files')
  writeFileSync(list, [...files, 'window/dist'].join('\n'))
  mkdirSync(OUT, { recursive: true })
  const file = join(OUT, `${name}.tar.gz`)
  run('tar', ['--no-xattrs', '-czf', file, '-T', list])
  const signature = sign(null, readFileSync(file), createPrivateKey(signingKey()))
  writeFileSync(`${file}.sig`, signature.toString('base64'))
  writeFileSync(join(OUT, 'alpha-server-latest'), name)
  console.log(`Made ${name}.`)
}

// the named Alpha a command is for (as avilo, anywhere after the command; pnpm keeps --flags for
// itself), and the rest of what was said
const given = process.argv.slice(2)
const at = given.indexOf('as')
const named = at >= 0 ? (given[at + 1] ?? '') : ''
if (at >= 0 && !/^[a-z0-9]+$/.test(named))
  throw new Error('An Alpha’s name is small letters and digits.')
if (at >= 0) given.splice(at, 2)
const [what, host, ...rest] = given
const as = named ? ` ${named}` : ''

// The Alpha at its own domain: Caddy in front of it, with a certificate it keeps renewed, one file
// a domain under /etc/caddy/alphas.
async function domainFor(host: string, domain: string, port: string): Promise<void> {
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain))
    throw new Error('Give the domain as a name: alpha.example.com.')
  remote(
    host,
    [
      'command -v caddy >/dev/null || {',
      'sudo apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https curl;',
      "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg;",
      "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null;",
      'sudo apt-get update -qq; sudo apt-get install -y -qq caddy; }',
    ].join(' '),
  )
  remote(
    host,
    [
      'sudo mkdir -p /etc/caddy/alphas',
      `printf '%s {\\n\\treverse_proxy 127.0.0.1:%s\\n}\\n' ${domain} ${port} | sudo tee /etc/caddy/alphas/${domain}.caddy >/dev/null`,
      "grep -q 'import /etc/caddy/alphas/\\*' /etc/caddy/Caddyfile 2>/dev/null || printf 'import /etc/caddy/alphas/*\\n' | sudo tee /etc/caddy/Caddyfile >/dev/null",
      'sudo systemctl reload-or-restart caddy',
    ].join(' && '),
  )
  // the certificate comes on the first request: until it answers, Alpha is not told its address
  for (let i = 0; i < 30; i++) {
    try {
      execFileSync('curl', ['-fsS', '-o', '/dev/null', `https://${domain}/api/health`])
      remote(host, `sudo alpha${as} address https://${domain}`)
      return
    } catch {
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
  throw new Error(
    `https://${domain} did not answer. Check that the domain points at the machine’s fixed IP and that its firewall lets in 80 and 443.`,
  )
}

const portOf = (host: string) =>
  named
    ? out('ssh', [...SSH, host, `sudo sed -n 's/^${named} \\([0-9]*\\)$/\\1/p' /etc/alpha/ports`])
    : '4700'

if (what === 'package') packageIt()
else if (what === 'pc') {
  // the same signed release a server takes, with its signature, in one file for a PC's Alpha
  packageIt()
  const name = latest()
  const file = join(OUT, `alpha-update-${name.replace(/^alpha-server-/, '')}.tar`)
  run('tar', ['-cf', file, '-C', OUT, `${name}.tar.gz`, `${name}.tar.gz.sig`])
  console.log(`The update for a PC's Alpha: ${file}`)
} else if (what === 'setup' && host && rest[0]) {
  const dir = mkdtempSync(join(tmpdir(), 'alpha-setup-'))
  for (const f of ['setup.sh', 'room.sh', 'alpha', 'alpha.service', 'verify.mjs'])
    copyFileSync(join(SERVER_FILES, f), join(dir, f))
  copyFileSync(join(ROOT, 'core', 'config', 'signing-key.pub'), join(dir, 'signing-key.pub'))
  copyFileSync(join(ROOT, '.nvmrc'), join(dir, '.nvmrc'))
  copyFileSync(join(ROOT, 'package.json'), join(dir, 'package.json'))
  remote(host, 'rm -rf /tmp/alpha-setup && mkdir -p /tmp/alpha-setup')
  run('scp', ['-q', '-r', ...SSH, `${dir}/.`, `${host}:/tmp/alpha-setup`])
  remote(
    host,
    `sudo sh /tmp/alpha-setup/setup.sh ${JSON.stringify(rest[0])} ${JSON.stringify(rest[1] ?? '')} ${named}`,
  )
} else if (what === 'room' && host) {
  put(host, [join(SERVER_FILES, 'room.sh')], '/tmp/alpha-room.sh')
  remote(host, 'sudo sh /tmp/alpha-room.sh; rm -f /tmp/alpha-room.sh')
} else if (what === 'update' && host) {
  const name = latest()
  const file = join(OUT, `${name}.tar.gz`)
  put(host, [file, `${file}.sig`], '/tmp/')
  remote(host, `sudo alpha${as} update /tmp/${name}.tar.gz /tmp/${name}.tar.gz.sig`)
} else if (what === 'spaces' && host && rest[0]) {
  const q = (v: string) => `'${v.replace(/'/g, `'\\''`)}'`
  const there = (...args: string[]) =>
    remote(
      host,
      `sudo /opt/alpha/node/bin/node /opt/alpha/current-door/release/server/spaces.mjs ${args.map(q).join(' ')}`,
    )
  const [act = '', ...said] = rest
  const name = act === 'init' || act === 'update' ? latest() : ''
  const file = join(OUT, `${name}.tar.gz`)
  if (act === 'init') {
    // the door starts on the release named here; its spaces then follow the door's
    put(host, [file, `${file}.sig`, join(SERVER_FILES, 'door-release.sh')], '/tmp/')
    remote(host, `sudo sh /tmp/door-release.sh /tmp/${name}.tar.gz /tmp/${name}.tar.gz.sig`)
    there('setup')
    there('init', said[0] ?? '')
  } else if (act === 'update') {
    put(host, [file, `${file}.sig`], '/tmp/')
    there('update', `/tmp/${name}.tar.gz`, `/tmp/${name}.tar.gz.sig`)
  } else if (act === 'template') {
    put(host, said, '/tmp/')
    there('template', ...said.map((f) => `/tmp/${f.split('/').at(-1)}`))
    remote(host, `rm -f ${said.map((f) => q(`/tmp/${f.split('/').at(-1)}`)).join(' ')}`)
  } else if (act === 'open') {
    const link = execFileSync(
      'ssh',
      [
        ...SSH,
        host,
        `sudo /opt/alpha/node/bin/node /opt/alpha/current-door/release/server/spaces.mjs link ${q(said[0] ?? '')}`,
      ],
      { encoding: 'utf8' },
    ).trim()
    run('open', [link])
    console.log('Opened their link in your browser.')
  } else there(act, ...said)
} else if (what === 'bridge' && host) {
  // the newest signed zip for each computer, into the Alpha's own bridge folder
  const dir = join(ROOT, '.data', 'bridge')
  // each file with its signatures: Kenil's (.sig) and, for an update, the updater key's; only the
  // newest version for each computer, never every one built (they add up to more than a gigabyte)
  const all = readdirSync(dir).filter((f) =>
    /^alpha-bridge-.*\.(zip|dmg|exe|gz)(\.sig|\.updater\.sig)?$/.test(f),
  )
  const of = (f: string) => /^alpha-bridge-(\d+)\.(\d+)\.(\d+)-([a-z]+-[a-z0-9]+)/.exec(f)
  const newest = new Map<string, number[]>()
  for (const f of all) {
    const m = of(f)
    if (!m) continue
    const v = [Number(m[1]), Number(m[2]), Number(m[3])]
    const was = newest.get(m[4] ?? '') ?? [-1, -1, -1]
    const later = v.findIndex((x, i) => x !== was[i])
    if (later >= 0 && (v[later] ?? 0) > (was[later] ?? 0)) newest.set(m[4] ?? '', v)
  }
  const files = all
    .filter((f) => {
      const m = of(f)
      return !!m && newest.get(m[4] ?? '')?.join('.') === `${m[1]}.${m[2]}.${m[3]}`
    })
    .map((f) => join(dir, f))
  if (!files.length) throw new Error('No Bridge here yet: pnpm bridge mac first.')
  put(host, files, '/tmp/')
  const user = named ? `alpha-${named}` : 'alpha'
  const there = `/home/${user}/data/bridge`
  const names = files.map((f) => `/tmp/${f.split('/').at(-1)}`).join(' ')
  remote(
    host,
    `sudo install -d -o ${user} -g ${user} ${there} && sudo install -o ${user} -g ${user} -m 644 ${names} ${there}/ && rm -f ${names}`,
  )
  console.log(`The Bridge is in ${there}.`)
} else if (what === 'plugins' && host) {
  // first-party plugins by name, in this repository's plugins/ (rules P1, R5)
  for (const p of rest)
    if (!/^[a-z][a-z0-9-]*$/.test(p) || !existsSync(join(ROOT, 'plugins', p)))
      throw new Error(`There is no plugin called ${p} in plugins/.`)
  remote(host, `sudo alpha${as} plugins ${rest.join(' ')}`)
} else if (what === 'link' && host) {
  const link = execFileSync('ssh', [...SSH, host, `sudo alpha${as} link`], {
    encoding: 'utf8',
  }).trim()
  if (!link) throw new Error('The server gave no link: the owner may have a password already.')
  run('open', [link])
  console.log('Opened the owner’s link in your browser.')
} else if (what === 'address' && host && rest[0] === 'domain') {
  await domainFor(host, rest[1] ?? '', portOf(host))
} else if (what === 'address' && host && named) {
  // a named Alpha on Tailscale: private, at the machine's address and its own port; or public, on
  // the owner's word, through Funnel, which opens only 443, 8443 and 10000 (8443 here: the first
  // Alpha keeps 443)
  const port = portOf(host)
  if (!port) throw new Error(`There is no Alpha called ${named} on that machine.`)
  const open = rest[0] === 'public'
  const at = open ? '8443' : port
  await tailscale(host, `sudo tailscale serve --https=${port} off || true`)
  await tailscale(
    host,
    `sudo tailscale ${open ? 'funnel' : 'serve'} --bg --https=${at} http://127.0.0.1:${port}`,
  )
  const status = JSON.parse(out('ssh', [...SSH, host, 'tailscale status --json'])) as {
    Self: { DNSName: string }
  }
  remote(host, `sudo alpha${as} address https://${status.Self.DNSName.replace(/\.$/, '')}:${at}`)
} else if (what === 'address' && host) {
  // up once; a machine already up keeps its name (and the addresses given out with it)
  await tailscale(host, 'tailscale status >/dev/null 2>&1 || sudo tailscale up --hostname=alpha')
  // public: the same address, open to anyone, each person still signing in
  const open = rest[0] === 'public'
  // only the first Alpha's 443 changes: a named Alpha's own port stays as it is
  await tailscale(host, `sudo tailscale ${open ? 'serve' : 'funnel'} --https=443 off || true`)
  await tailscale(host, `sudo tailscale ${open ? 'funnel' : 'serve'} --bg 4700`)
  const status = JSON.parse(out('ssh', [...SSH, host, 'tailscale status --json'])) as {
    Self: { DNSName: string }
  }
  remote(host, `sudo alpha address https://${status.Self.DNSName.replace(/\.$/, '')}`)
} else {
  console.error(
    'Say: pnpm server setup|package|update|room|bridge|spaces|plugins|link|address. The top of scripts/server.ts says how.',
  )
  process.exit(1)
}
