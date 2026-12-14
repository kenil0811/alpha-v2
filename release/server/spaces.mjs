// The spaces of a hosted Alpha (docs/rules.md, A9), made and kept on the machine itself, as root:
//   init <https address>              the front door, the parts every space shares, and this command
//   add [host] <email> <name>         a person's own space, with the template in it; prints their link
//   link <space> [forgot]             a new one-time link for someone who has not set a password yet, or who
//                                     forgot it and asked for one
//   remove <space>                    someone who leaves: no way in, their space stopped, its data kept
//   list                              who there is
//   template <pack.alphakit> …        the modules a new space starts with; spaces there already get them too
//   update <release> <signature>      the door and every space on a newer release, one after another
//   work                              what the front door asked for (alpha-spaces.path runs it)
// A space is a named Alpha (setup.sh): its own system user, data, sealed secrets, service and port. The door
// alone is reached from outside.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  chmodSync,
  chownSync,
  closeSync,
  constants,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, join } from 'node:path'

const DOOR = '/var/lib/alpha-door'
const SETUP = '/opt/alpha/setup' // setup.sh and what it stands on, as the release had them
const PARTS = '/opt/alpha/parts'
const CURRENT = '/opt/alpha/current-door'
const LIST = join(DOOR, 'spaces.json')
const TEMPLATE = join(DOOR, 'template')
const ASKS = join(DOOR, 'own', 'asks')
const DONE = join(DOOR, 'done')
const NODE = '/opt/alpha/node/bin/node'
const TAKEN = ['door', 'parts', 'setup', 'spaces', 'host', 'root']
const ENV = {
  ...process.env,
  PATH: '/opt/alpha/node/bin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
}

// Every program is run by its arguments, never through a shell: a name is only ever a name.
const run = (cmd, args, env = {}) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    cwd: '/', // never the folder of whoever asked: another user may not read it
    env: { ...ENV, ...env },
  })
const ok = (cmd, args) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore', env: ENV })
    return true
  } catch {
    return false
  }
}
const idOf = (user, of = '-u') => Number(run('id', [of, user]).trim())
const spaces = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : [])
function keep(file, text, mode, group) {
  writeFileSync(`${file}.new`, text, { mode })
  chownSync(`${file}.new`, 0, group)
  chmodSync(`${file}.new`, mode)
  renameSync(`${file}.new`, file)
}
const keepList = (list) =>
  keep(LIST, JSON.stringify(list, null, 1), 0o640, idOf('alpha-door', '-g'))
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
function healthy(port, tries = 120) {
  for (let i = 0; i < tries; i++) {
    if (ok('curl', ['-fsS', '-o', '/dev/null', `http://127.0.0.1:${port}/api/health`])) return true
    sleep(1000)
  }
  return false
}

function init(address) {
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(address ?? ''))
    throw new Error('Say the https address people reach it at.')
  if (!ok('id', ['alpha-door']))
    run('useradd', ['--system', '--home-dir', DOOR, '--shell', '/usr/sbin/nologin', 'alpha-door'])
  const [u, g] = [idOf('alpha-door'), idOf('alpha-door', '-g')]
  mkdirSync(join(DOOR, 'own', 'asks'), { recursive: true })
  mkdirSync(TEMPLATE, { recursive: true })
  mkdirSync(DONE, { recursive: true })
  chmodSync(DOOR, 0o755)
  for (const d of [join(DOOR, 'own'), ASKS]) {
    chownSync(d, u, g)
    chmodSync(d, 0o700)
  }
  chownSync(DONE, 0, g)
  chmodSync(DONE, 0o750)
  chmodSync(TEMPLATE, 0o700)
  writeFileSync(join(DOOR, 'address'), address)
  if (!existsSync(LIST)) keepList([])
  for (const s of spaces()) addressOf(s.name, address)
  parts()
  for (const f of ['alpha-door.service', 'alpha-spaces.service', 'alpha-spaces.path'])
    copyFileSync(join(SETUP, f), join('/etc/systemd/system', f))
  run('systemctl', ['daemon-reload'])
  run('systemctl', ['enable', '--now', 'alpha-door.service', 'alpha-spaces.path'])
  run('systemctl', ['restart', 'alpha-door.service'])
  if (!healthy(4600, 30)) throw new Error('The front door did not start: journalctl -u alpha-door.')
  console.log(`The front door is up at ${address}.`)
}

// The shared parts, made by a user of their own and then root's: a space reads them and never changes them.
function parts() {
  if (existsSync(join(PARTS, '.ready'))) return
  if (!ok('id', ['alpha-parts']))
    run('useradd', ['--system', '--home-dir', PARTS, '--shell', '/usr/sbin/nologin', 'alpha-parts'])
  mkdirSync(PARTS, { recursive: true })
  chownSync(PARTS, idOf('alpha-parts'), idOf('alpha-parts', '-g'))
  console.log('Making the parts every space shares. This takes some minutes, once.')
  run('runuser', [
    '-u',
    'alpha-parts',
    '--',
    'env',
    `HOME=${PARTS}`,
    `PATH=${ENV.PATH}`,
    NODE,
    `${CURRENT}/core/src/door/parts.ts`,
    PARTS,
  ])
  run('chown', ['-R', 'root:root', PARTS])
  run('chmod', ['-R', 'a+rX,go-w', PARTS])
  writeFileSync(join(PARTS, '.ready'), '')
}

// A name for a person's space: the start of their own, with a number where it is taken.
function nameFor(person) {
  const base =
    person
      .normalize('NFKD')
      .toLowerCase()
      .split(/[\s.'’-]+/)[0]
      .replace(/[^a-z0-9]/g, '')
      .replace(/^[0-9]+/, '')
      .slice(0, 12) || 'space'
  for (let i = 1; i < 1000; i++) {
    const name = i === 1 ? base : `${base}${i}`
    if (
      name.length > 1 &&
      !TAKEN.includes(name) &&
      !ok('id', [`alpha-${name}`]) &&
      !spaces().some((s) => s.name === name)
    )
      return name
  }
  throw new Error('No name is left for them.')
}
const portOf = (name) =>
  Number(
    new RegExp(`^${name} (\\d+)$`, 'm').exec(readFileSync('/etc/alpha/ports', 'utf8'))?.[1] ?? 0,
  )
const homeOf = (name) => `/home/alpha-${name}/data`
function addressOf(name, address) {
  const file = join(homeOf(name), 'alpha.yaml')
  const rest = readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('public_address:'))
  writeFileSync(file, `${[...rest, `public_address: "${address}"`].join('\n')}\n`)
}

// A request to a space on this machine. What proves it is said on the way in and not as arguments, which
// every user of the machine can read; none of it has a quote or a line end to break out with.
function asking(name, method, path, headers, body = {}) {
  const lines = [
    'fail',
    'silent',
    'show-error',
    `request = "${method}"`,
    ...headers.map((h) => `header = "${h}"`),
    'header = "content-type: application/json"',
    ...(method === 'POST' ? [`data = "${JSON.stringify(body).replace(/[\\"]/g, '\\$&')}"`] : []),
    `url = "http://127.0.0.1:${portOf(name)}${path}"`,
  ]
  if (lines.some((l) => /[\r\n]/.test(l))) throw new Error('That is not something to ask.')
  return JSON.parse(
    execFileSync('curl', ['-K', '-'], {
      encoding: 'utf8',
      env: ENV,
      stdio: ['pipe', 'pipe', 'inherit'],
      input: lines.join('\n'),
    }),
  )
}
// with the space's own key, which only this machine holds
const askSpace = (name, method, path, body) => {
  const token = readFileSync(join(homeOf(name), 'token'), 'utf8').trim()
  return asking(name, method, path, ['x-alpha-cli: 1', `x-alpha-token: ${token}`], body)
}

// Their way in: a one-time link to choose a password, asked of their own space with the key only this
// machine holds. Never for someone who has a password: a new link would take theirs away, and let
// whoever asked for it in. A password someone forgot is the exception, and only at the machine itself:
// the front door can never ask for it.
function linkOf(name, forgot = false) {
  const owner = askSpace(name, 'GET', '/api/accounts').find((a) => a.role === 'owner')
  if (!owner) throw new Error('Their space is still starting. Ask again in a minute.')
  if (owner.state === 'in' && !forgot)
    throw new Error('They have a password already: they sign in with it.')
  return askSpace(name, 'POST', `/api/accounts/${owner.id}/link`).link
}

function add(person, email, host = false) {
  if (!/^\p{L}[\p{L}\p{M} .'’-]{0,59}$/u.test(person)) throw new Error('Say the person’s name.')
  if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email))
    throw new Error('That is not an email address.')
  if (spaces().some((s) => s.email === email)) throw new Error(`${email} has a space here already.`)
  const name = nameFor(person)
  const address = readFileSync(join(DOOR, 'address'), 'utf8').trim()
  run('sh', [join(SETUP, 'setup.sh'), person, address, name], {
    ALPHA_SPACE: name,
    ALPHA_EMAIL: email,
  })
  const [user, home] = [`alpha-${name}`, homeOf(name)]
  const [u, g] = [idOf(user), idOf(user, '-g')]
  const own = (path, mode) => {
    chownSync(path, u, g)
    chmodSync(path, mode)
  }
  // the shared parts as the same files on the disk: their folders are the space's, the files stay root's
  for (const d of ['envs', 'browsers'])
    if (existsSync(join(PARTS, d)) && !existsSync(join(home, d))) {
      run('cp', ['-al', join(PARTS, d), join(home, d)])
      run('find', [join(home, d), '-type', 'd', '-exec', 'chown', `${user}:${user}`, '{}', '+'])
    }
  const key = randomBytes(32).toString('base64url')
  writeFileSync(join(home, 'door.key'), key, { mode: 0o600 })
  own(join(home, 'door.key'), 0o600)
  for (const d of ['kits', 'kits/inbox', 'bridge']) {
    mkdirSync(join(home, d), { recursive: true })
    own(join(home, d), 0o750)
  }
  for (const f of readdirSync(TEMPLATE)) {
    copyFileSync(join(TEMPLATE, f), join(home, 'kits', 'inbox', f))
    own(join(home, 'kits', 'inbox', f), 0o640)
  }
  if (existsSync(join(DOOR, 'bridge')))
    for (const f of readdirSync(join(DOOR, 'bridge')))
      cpSync(join(DOOR, 'bridge', f), join(home, 'bridge', f))
  run('ln', ['-sfn', run('readlink', ['-f', CURRENT]).trim(), `/opt/alpha/current-${name}`])
  run('sh', [join(SETUP, 'room.sh')])
  run('systemctl', ['restart', user])
  const port = portOf(name)
  if (!healthy(port)) throw new Error(`Their space did not start: journalctl -u ${user}.`)
  keepList([
    ...spaces(),
    { name, person, email, port, key, madeAt: new Date().toISOString(), host },
  ])
  return { name, link: linkOf(name) }
}

function link(name, forgot = false) {
  if (!spaces().some((s) => s.name === name)) throw new Error('That person is not here.')
  return { name, link: linkOf(name, forgot) }
}

// Whoever runs this Alpha into someone's space (docs/rules.md, A10): the session the door was handed is put
// to their own space first, which says whose it is, so the door's word alone opens nothing. What comes
// back is a code for that space, good once and for a minute.
function visit(name, by, session) {
  const host = spaces().find((s) => s.name === by && s.host)
  if (!host || !/^[A-Za-z0-9_%-]{20,200}$/.test(session))
    throw new Error('That is not yours to open.')
  if (name === by || !spaces().some((s) => s.name === name))
    throw new Error('That person is not here.')
  let me
  try {
    me = asking(by, 'GET', '/api/me', [`cookie: alpha_session_${host.port}=${session}`])
  } catch {
    throw new Error('Sign in to your own space first.')
  }
  if (me.user?.role !== 'owner' || me.visit) throw new Error('That is not yours to open.')
  return askSpace(name, 'POST', '/api/visits', { space: by, name: host.person })
}

// Someone who leaves: the door no longer knows them and their space stops. What is in it stays on the
// machine, under their own user, until someone deletes it there by hand.
function remove(name) {
  const s = spaces().find((x) => x.name === name)
  if (!s) throw new Error('That person is not here.')
  keepList(spaces().filter((x) => x.name !== name))
  run('systemctl', ['disable', '--now', `alpha-${name}`])
  console.log(`${s.person} is out. What was in their space is still in ${homeOf(name)}.`)
}

function template(files) {
  for (const f of files) {
    if (!f.endsWith('.alphakit')) throw new Error(`${f} is not a pack.`)
    const kind = basename(f).replace(/-\d+\.\d+\.\d+\.alphakit$/, '')
    // the newest of a module alone
    for (const was of readdirSync(TEMPLATE))
      if (was.startsWith(`${kind}-`)) rmSync(join(TEMPLATE, was))
    copyFileSync(f, join(TEMPLATE, basename(f)))
    for (const s of spaces()) {
      const to = join(homeOf(s.name), 'kits', 'inbox', basename(f))
      copyFileSync(f, to)
      chownSync(to, idOf(`alpha-${s.name}`), idOf(`alpha-${s.name}`, '-g'))
    }
  }
  for (const s of spaces()) {
    run('systemctl', ['restart', `alpha-${s.name}`])
    healthy(s.port)
  }
  console.log(`A new space starts with: ${readdirSync(TEMPLATE).join(', ') || 'nothing'}.`)
}

function update(file, sig) {
  const failed = []
  for (const s of spaces()) {
    try {
      console.log(run('/usr/local/bin/alpha', [s.name, 'update', file, sig]).trim())
    } catch {
      failed.push(s.person)
    }
  }
  const to = spaces().length
    ? run('readlink', ['-f', `/opt/alpha/current-${spaces()[0].name}`]).trim()
    : null
  if (to && !failed.length) {
    run('ln', ['-sfn', to, CURRENT])
    takeSetup()
    run('systemctl', ['restart', 'alpha-door.service'])
    if (!healthy(4600, 30)) throw new Error('The front door did not start on it.')
  }
  if (failed.length)
    throw new Error(`Not updated: ${failed.join(', ')}. The front door stays as it was.`)
}
// what a space is set up with, from the release the door is on
function takeSetup() {
  mkdirSync(SETUP, { recursive: true })
  const from = run('readlink', ['-f', CURRENT]).trim()
  for (const f of readdirSync(join(from, 'release', 'server')))
    copyFileSync(join(from, 'release', 'server', f), join(SETUP, f))
  copyFileSync(join(from, 'core', 'config', 'signing-key.pub'), join(SETUP, 'signing-key.pub'))
  for (const f of ['.nvmrc', 'package.json']) copyFileSync(join(from, f), join(SETUP, f))
}

// What the front door asked for: each ask checked here again, as if a stranger wrote it, and done.
function work() {
  for (const f of readdirSync(ASKS)) {
    const id = /^([0-9a-f-]{36})\.json$/.exec(f)?.[1]
    const at = join(ASKS, f)
    if (!id) {
      if (!f.endsWith('.new')) rmSync(at, { force: true, recursive: true })
      continue
    }
    let out
    try {
      const fd = openSync(at, constants.O_RDONLY | constants.O_NOFOLLOW)
      const ask = JSON.parse(readFileSync(fd, 'utf8').slice(0, 4096))
      closeSync(fd)
      if (ask.do === 'add') out = add(String(ask.person), String(ask.email))
      else if (ask.do === 'link') out = link(String(ask.name))
      else if (ask.do === 'visit')
        out = visit(String(ask.name), String(ask.by), String(ask.session))
      else out = { problem: 'That is not something the machine does.' }
    } catch (err) {
      console.error(err)
      out = { problem: err instanceof Error ? err.message : String(err) }
    }
    rmSync(at, { force: true })
    keep(join(DONE, `${id}.json`), JSON.stringify(out), 0o640, idOf('alpha-door', '-g'))
  }
  // an answer holds a link: gone once it is an hour old
  for (const f of readdirSync(DONE))
    if (Date.now() - statSync(join(DONE, f)).mtimeMs > 3_600_000)
      rmSync(join(DONE, f), { force: true })
}

const [what, ...rest] = process.argv.slice(2)
try {
  if (what === 'init') init(rest[0])
  else if (what === 'setup') takeSetup()
  else if (what === 'add') {
    const host = rest[0] === 'host'
    const [email, ...person] = host ? rest.slice(1) : rest
    const made = add(person.join(' '), String(email).toLowerCase(), host)
    console.log(`Made ${made.name}. ${made.link ?? 'It gave no link yet: ask for one with link.'}`)
  } else if (what === 'link') console.log(link(rest[0], rest[1] === 'forgot').link)
  else if (what === 'remove') remove(rest[0])
  else if (what === 'list')
    for (const s of spaces())
      console.log(`${s.name}\t${s.port}\t${s.person}${s.host ? ' (runs it)' : ''}`)
  else if (what === 'template') template(rest)
  else if (what === 'update') update(rest[0], rest[1])
  else if (what === 'work') work()
  else throw new Error('Say: init, add, link, remove, list, template, update or work.')
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
