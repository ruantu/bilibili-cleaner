import { normalizeUid, UidFilter, uidFromSpaceUrl } from '@/modules/filters/core/uid'
import fetchHook from '@/utils/fetch'

export const uploaderFilter = new UidFilter('dynamic')
export const uploaderStatusKey = 'dyn-uploader-filter-status'

// 顶栏按作品链接，动态列表按动态 ID 关联发布人。只在当前页缓存，不按昵称推断。
const authors = {
    nav: new Map<string, string | null>(),
    all: new Map<string, string | null>(),
}

// 长列表翻页后，已渲染的卡片不应因缓存淘汰而重新显示。节点复用时仍须核对作品。
const resolved = new WeakMap<HTMLElement, { key: string; uid: string }>()

const lookup = (card: HTMLElement, kind: keyof typeof authors, key: string | null | undefined) => {
    if (!key) return
    const uid = authors[kind].get(key)
    const prior = resolved.get(card)
    if (uid === null) {
        resolved.delete(card)
        return
    }
    if (!uid) return prior?.key === key ? prior.uid : undefined
    if (prior?.key !== key || prior.uid !== uid) resolved.set(card, { key, uid })
    return uid
}

// 仅匹配由路径确定作品的链接，忽略分享参数、锚点和尾部斜杠。
const contentKey = (href: string | null | undefined) => {
    if (!href) return
    try {
        const url = new URL(href, 'https://www.bilibili.com')
        if (!/^https?:$/.test(url.protocol)) return
        const path = url.pathname.replace(/\/$/, '')
        const work = /^\/(?:video\/(?:BV[\da-zA-Z]+|av\d+)|read\/cv\d+|opus\/\d+)$/
        if (
            (url.host === 'www.bilibili.com' && work.test(path)) ||
            (url.host === 't.bilibili.com' && /^\/\d+$/.test(path))
        ) {
            return url.host + path
        }
    } catch {
        return
    }
}

export const registerFeed = (kind: keyof typeof authors, refresh: () => void) => {
    const cache = authors[kind]
    const endpoint = `/x/polymer/web-dynamic/v1/feed/${kind}`
    fetchHook.addPostFn(async (input, init, resp) => {
        if (!uploaderFilter.isEnable || !resp) return
        try {
            const request = typeof input === 'string' || input instanceof URL ? undefined : input
            if ((init?.method ?? request?.method ?? 'GET').toUpperCase() !== 'GET') return
            const url = new URL(request?.url ?? String(input), location.origin)
            if (url.origin !== 'https://api.bilibili.com' || url.pathname !== endpoint) return
            const items = (await resp.clone().json())?.data?.items
            if (!Array.isArray(items) || !uploaderFilter.isEnable) return
            let changed = false
            for (const item of items) {
                const key = kind === 'nav' ? contentKey(item?.jump_url) : item?.id_str
                if (typeof key !== 'string' || !key || (kind === 'all' && !/^[1-9]\d*$/.test(key))) continue
                const author = kind === 'nav' ? item?.author : item?.modules?.module_author
                const space = typeof author?.jump_url === 'string' ? author.jump_url : undefined
                const uid = normalizeUid(author?.mid) ?? uidFromSpaceUrl(space)
                if (!uid) continue
                const previous = cache.get(key)
                if (previous === uid || previous === null) continue
                // 同一作品对应多个发布人时，不能再用这个键识别用户。
                cache.set(key, previous === undefined ? uid : null)
                if (cache.size > 512) cache.delete(cache.keys().next().value!)
                changed = true
            }
            if (changed) refresh()
        } catch {
            // 不影响原页面读取响应。
        }
    })
}

const userUid = (node: Element | null) =>
    normalizeUid(node?.getAttribute('data-mid')) ??
    normalizeUid(node?.getAttribute('data-uid')) ??
    uidFromSpaceUrl(node?.closest('a[href]')?.getAttribute('href')) ??
    uidFromSpaceUrl(node?.querySelector('a[href]')?.getAttribute('href'))

export const headerUid = (card: HTMLElement) => {
    const uid = userUid(card.querySelector('.user-name'))
    if (uid) return uid
    return lookup(card, 'nav', contentKey(card.getAttribute('href')))
}

// 不从正文、@ 提及或转发原文中提取发布人。
const publisherElement = (card: Element, selector: string) => {
    const node = card.querySelector(selector)
    return node?.closest('.bili-dyn-content, .bili-dyn-content__orig') ? null : node
}

export const publisherTitle = (card: HTMLElement) => publisherElement(card, '.bili-dyn-title__text')

const componentUid = (item: Element) => {
    const props = (item as any).__vue__ ?? (item as any).__VUE__?.[0]?.props
    const post = props?.item ?? props?.data ?? props?.dyn
    return normalizeUid(post?.modules?.module_author?.mid)
}

export const dynamicUid = (card: HTMLElement) => {
    const item = publisherElement(card, '.bili-dyn-item') ?? card
    const uid =
        userUid(publisherTitle(card)) ??
        userUid(publisherElement(item, '.bili-dyn-item__avatar')) ??
        componentUid(item) ??
        (item !== card ? componentUid(card) : undefined)
    if (uid) return uid
    const time = publisherElement(item, '.bili-dyn-item__header .bili-dyn-time')
    const link = time?.closest('a[href]') ?? time?.querySelector('a[href]')
    const key = contentKey(link?.getAttribute('href'))
    const id =
        card.getAttribute('data-did') ??
        item.getAttribute('data-did') ??
        key?.match(/^(?:t\.bilibili\.com\/|www\.bilibili\.com\/opus\/)(\d+)$/)?.[1]
    return lookup(card, 'all', id)
}
