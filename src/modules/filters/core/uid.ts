import type { FilterContextMenu, SelectorFn } from '@/types/filter'
import type { IEditorItem } from '@/types/item'
import { GM_getValue, GM_setValue } from '$'
import { StringFilter } from './subFilters/stringFilter'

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

// 不把字符串转为 Number，避免长 UID 被舍入。数字来源若已丢失精度则放弃。
export const normalizeUid = (value: unknown): string | undefined => {
    if (typeof value === 'number') {
        return Number.isSafeInteger(value) && value > 0 ? String(value) : undefined
    }
    if (typeof value === 'string') {
        const uid = value.trim().replace(/^0+/, '')
        return /^\d+$/.test(uid) ? uid : undefined
    }
}

export const uidFromSpaceUrl = (url: string | null | undefined): string | undefined => {
    const match = url?.trim().match(/^(?:https?:)?\/\/space\.bilibili\.com\/(\d+)(?:[/?#]|$)/i)
    return normalizeUid(match?.[1])
}

export class UidFilter extends StringFilter {
    private readonly list: (typeof lists)[keyof typeof lists]

    constructor(scope: keyof typeof lists) {
        super()
        this.list = lists[scope]
    }

    private read(): string[] {
        const data = GM_getValue<unknown>(this.list.key, [])
        if (!Array.isArray(data)) {
            return []
        }
        return [...new Set(data.map(normalizeUid).filter((v): v is string => !!v))]
    }

    load() {
        this.setParam(this.read())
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
        const remove = this.read().includes(uid)
        menus.push({
            name: `${remove ? '解除屏蔽' : '屏蔽'}${this.list.label} ${name ? name + ' ' : ''}(UID ${uid})`,
            fn: () => {
                // 菜单打开后其他标签页可能也修改了名单。按菜单显示的操作更新最新列表。
                const rest = this.read().filter((v) => v !== uid)
                const next = remove ? rest : [uid, ...rest]
                GM_setValue(this.list.key, next)
                this.setParam(next)
                refresh()
            },
        })
    }
}
