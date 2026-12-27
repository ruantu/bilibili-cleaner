// Node 24 内置 TypeScript 支持。用内存存储和最小页面替身加载实际页面入口、菜单和过滤器。
import { registerHooks } from 'node:module'

export const storage = new Map()
export const reads = []
export const hooks = []
export const observers = new Map()
export const shadowStore = new Map()
export const timing = { throttle: (fn) => fn }
export const listeners = new Map()
export const GM_addValueChangeListener = (key, fn) => {
    if (!listeners.has(key)) listeners.set(key, new Set())
    listeners.get(key).add(fn)
    return listeners.get(key).size
}
export const GM_listValues = () => [...storage.keys()]
export const GM_deleteValue = (key) => storage.delete(key)
export const GM_getValue = (key, fallback) => {
    reads.push(key)
    return structuredClone(storage.has(key) ? storage.get(key) : fallback)
}
export const GM_setValue = (key, value, remote = false) => {
    const old = storage.get(key)
    storage.set(key, structuredClone(value))
    for (const fn of listeners.get(key) ?? []) fn(key, old, structuredClone(value), remote)
}
export const unsafeWindow = {}

globalThis.document = { readyState: 'complete', querySelectorAll: () => [] }
globalThis.location = new URL('https://search.bilibili.com/')
globalThis.HTMLAnchorElement = class {}
globalThis.Element = class {
    static [Symbol.hasInstance](node) {
        return !!node?.attributes
    }
}
globalThis.MutationObserver = class {
    constructor(callback) {
        this.callback = callback
    }
    observe(target, options) {
        observers.set(target, { callback: this.callback, options })
    }
}
globalThis.requestAnimationFrame = (fn) => fn()
globalThis.fetch = () => {
    throw Error('测试不应发起请求')
}

const pages = ['Homepage', 'Video', 'Playlist', 'Bangumi', 'Search', 'Channel', 'Popular', 'Dynamic', 'Space', 'Festival']

const mocks = {
    '$': import.meta.url,
    '@/config': 'export default {filterVisitSign:"visited", filterHideSign:"hidden"}',
    '@/utils/fetch': `import {hooks} from '${import.meta.url}'; export default {addPostFn: fn => hooks.push(fn)}`,
    '@/utils/shadow': `import {shadowStore} from '${import.meta.url}'
        export default {shadowStore, addShadowObserver(){}}`,
    '@/utils/pageType': pages.map((page) => `export const isPage${page} = () => true`).join('\n'),
    // Node 仅剥离类型，旧代码以普通 import 导入的类型需提供占位导出。
    '@/types/collection': 'export let Group',
    '@/types/filter': `export let ContextMenuTargetHandler, FilterContextMenu, IMainFilter,
        ISubFilter, SelectorFn, SelectorResult, SubFilterPair`,
    '@vueuse/core': `import {timing} from '${import.meta.url}'
        export const useThrottleFn = (...args) => timing.throttle(...args)`,
    'es-toolkit/promise': 'export const limitAsync = fn => fn',
    'es-toolkit/array': 'export const uniq = arr => [...new Set(arr)]',
    'es-toolkit/string': 'export const escapeRegExp = RegExp.escape',
    'es-toolkit/math': 'export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))',
    'emoji-regex-xs': 'export default () => /\\p{Emoji}/gu',
    'n-gram': 'export const bigram = () => []',
}

registerHooks({
    resolve(id, context, next) {
        if (Object.hasOwn(mocks, id)) {
            const url = id === '$' ? import.meta.url : 'data:text/javascript,' + encodeURIComponent(mocks[id])
            return { shortCircuit: true, url }
        }
        if (id.startsWith('@/')) {
            return next(new URL('../src/' + id.slice(2) + '.ts', import.meta.url).href, context)
        }
        if (context.parentURL?.endsWith('.ts') && id.startsWith('.')) {
            return next(id + '.ts', context)
        }
        return next(id, context)
    },
})

export const element = (attributes = {}, textContent = '') => ({
    attributes,
    textContent,
    nodes: {},
    parents: {},
    classList: { contains: (name) => attributes.class === name },
    matches: (selector) => selector === attributes.tag,
    querySelector(selector) {
        return this.nodes[selector] ?? null
    },
    querySelectorAll(selector) {
        const node = this.querySelector(selector)
        return node ? [node] : []
    },
    closest(selector) {
        return this.parents[selector] ?? null
    },
    getAttribute: (key) => attributes[key] ?? null,
    hasAttribute: (key) => Object.hasOwn(attributes, key),
    setAttribute: (key, value) => {
        attributes[key] = value
    },
    removeAttribute: (key) => {
        delete attributes[key]
    },
    style: {
        setProperty(key, value) {
            this[key] = value
        },
        removeProperty(key) {
            delete this[key]
        },
    },
})

export const tick = () => new Promise((resolve) => setImmediate(resolve))
export const hidden = (card) => card.hasAttribute('hidden') || card.style.display === 'none'

export async function page(path, prefix, target) {
    document.querySelector = () => target
    const module = await import('../src/modules/filters/variety/' + path + '.ts')
    const items = module[prefix + 'Groups'].flatMap((group) => group.items)
    const editor = items.find((item) => item.legacyNameKey)
    const toggle = items.find((item) => item.type === 'switch' && item.name.includes('UID'))
    const handler = module[prefix + 'Handler']
    await module[prefix + 'Entry']()
    toggle.enableFn()
    await tick()
    return { editor, toggle, handler, items }
}
