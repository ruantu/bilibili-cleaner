import type { FilterContextMenu, SelectorFn } from '@/types/filter'
import type { IEditorItem } from '@/types/item'
import { normalizeUid, readUidList } from '@/utils/uid'
import { GM_addValueChangeListener, GM_setValue } from '$'
import { StringFilter } from './subFilters/stringFilter'

export { normalizeUid, uidFromSpaceUrl } from '@/utils/uid'

// 昵称可以是纯数字。旧键只供用户手动查看，绝不参与 UID 匹配。
const lists = {
    video: { label: 'UP主', key: 'global-uploader-uid-filter-value', legacyKey: 'global-uploader-filter-value' },
    comment: {
        label: '评论用户',
        key: 'global-comment-uid-filter-value',
        legacyKey: 'global-comment-username-filter-value',
    },
    dynamic: { label: '动态发布人', key: 'dyn-uploader-uid-filter-value', legacyKey: 'dyn-uploader-filter-value' },
    article: {
        label: '专栏作者',
        key: 'global-article-author-uid-filter-value',
        legacyKey: 'global-article-author-filter-value',
    },
}

export class UidFilter extends StringFilter {
    private readonly list: (typeof lists)[keyof typeof lists]
    private readonly refreshers = new Set<() => void>()
    private listening = false

    constructor(scope: keyof typeof lists) {
        super()
        this.list = lists[scope]
    }

    private sync = () => {
        const data = readUidList(this.list.key)
        if (data.unavailable) return data
        if (this.strSet.size !== data.values.length || data.values.some((uid) => !this.strSet.has(uid))) {
            this.setParam(data.values)
            if (this.isEnable) this.refreshers.forEach((refresh) => refresh())
        }
        return data
    }

    load(refresh?: () => void) {
        if (refresh) this.refreshers.add(refresh)
        // 过滤器与页面同寿命。动态主列表和顶栏共享同一个监听器。
        if (!this.listening) {
            this.listening = true
            try {
                GM_addValueChangeListener(this.list.key, (_key, _old, _next, remote) => {
                    // 本页的菜单和编辑器先完成自己的刷新，再通知共用同一存储键的其他实例。
                    if (remote === false) queueMicrotask(this.sync)
                    else this.sync()
                })
            } catch {
                // 不支持变更监听的管理器在重新聚焦或启用时同步。
            }
            if (typeof window !== 'undefined') window.addEventListener('focus', this.sync)
        }
        const data = readUidList(this.list.key)
        if (!data.unavailable) this.setParam(data.values)
    }

    enable() {
        this.load()
        super.enable()
    }

    firstBlocked(uids: string[]) {
        return uids.find((uid) => this.strSet.has(uid))
    }

    // coreCheck 将 Promise 拒绝视作命中。组件数据不可访问时应跳过这条规则。
    check(el: HTMLElement, selectorFn: SelectorFn) {
        return super.check(el, (card) => {
            try {
                return selectorFn(card)
            } catch {
                return undefined
            }
        })
    }

    editor(refresh: () => void): IEditorItem {
        const { key, label, legacyKey } = this.list
        return {
            type: 'editor',
            id: key,
            name: `编辑 ${label} UID 黑名单`,
            description: ['旧昵称名单已保留，可在编辑器中查看并手动迁移。'],
            editorTitle: `${label} UID 黑名单`,
            editorDescription: [
                '每行一个数字 UID。删除整行即可解除屏蔽，关闭时保存并去重。',
                '旧昵称不再用于屏蔽。请在对方个人空间核对 UID，纯数字昵称也需核对。',
            ],
            legacyNameKey: legacyKey,
            normalizeLine: normalizeUid,
            saveFn: () => {
                this.load()
                refresh()
            },
        }
    }

    addMenu(menus: FilterContextMenu[], value: unknown, name: string | undefined, refresh: () => void) {
        const uid = normalizeUid(value)
        if (!this.isEnable || !uid) {
            return
        }
        if (!this.sync().valid) return
        const remove = this.strSet.has(uid)
        menus.push({
            name: `${remove ? '解除屏蔽' : '屏蔽'}${this.list.label} ${name ? name + ' ' : ''}(UID ${uid})`,
            fn: () => this.update([uid], remove, refresh),
        })
    }

    addGroupMenu(menus: FilterContextMenu[], values: string[], refresh: () => void) {
        if (!this.isEnable) return
        const uids = [...new Set(values.map(normalizeUid).filter((uid): uid is string => !!uid))]
        if (uids.length < 2 || !this.sync().valid || uids.every((uid) => this.strSet.has(uid))) return
        menus.push({
            name: `屏蔽该作品已识别作者 (UID ${uids.join('、')})`,
            fn: () => this.update(uids, false, refresh),
        })
    }

    private update(uids: string[], remove: boolean, refresh: () => void) {
        // 菜单打开后其他标签页可能也修改了名单。重新校验后一次写入，批量屏蔽只增不删。
        if (!this.isEnable) return
        const { values, valid } = this.sync()
        if (!valid) return
        const next = remove ? values.filter((uid) => !uids.includes(uid)) : [...new Set([...uids, ...values])]
        GM_setValue(this.list.key, next)
        this.setParam(next)
        refresh()
    }
}
