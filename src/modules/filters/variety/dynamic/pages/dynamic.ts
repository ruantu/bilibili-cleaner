import { coreCheck } from '@/modules/filters/core/core'
import config from '@/config'
import { Group } from '@/types/collection'
import { ContextMenuTargetHandler, FilterContextMenu, IMainFilter, SelectorResult, SubFilterPair } from '@/types/filter'
import { logger } from '@/utils/logger'
import { isPageDynamic } from '@/utils/pageType'
import { GM_getValue } from '$'
import { convertTimeToSec, showEle, waitForEle } from '@/utils/tool'
import {
    DynContentFilter,
    DynDurationFilter,
    DynDynVideoFilter,
    DynPlaybackFilter,
    DynVideoTitleFilter,
} from '../subFilters/black'
import { DynContentWhiteFilter, DynVideoTitleWhiteFilter } from '../subFilters/white'
import { dynamicUid, publisherTitle, registerFeed, uploaderFilter, uploaderStatusKey } from '../uid'
import { refreshDynamicHeader } from './header'

const GM_KEYS = {
    black: {
        duration: {
            statusKey: 'dyn-duration-filter-status',
            valueKey: 'global-duration-filter-value',
        },
        title: {
            statusKey: 'dyn-title-keyword-filter-status',
            valueKey: 'global-title-keyword-filter-value',
        },
        content: {
            statusKey: 'dyn-content-keyword-filter-status',
            valueKey: 'global-content-keyword-filter-value',
        },
        // 动态视频
        dynVideo: {
            statusKey: 'dyn-dyn-video-filter-status',
        },
        // 直播回放
        playback: {
            statusKey: 'dyn-playback-filter-status',
        },
    },
    white: {
        title: {
            statusKey: 'dyn-video-title-white-filter-status',
            valueKey: 'global-title-keyword-whitelist-filter-value',
        },
        content: {
            statusKey: 'dyn-content-white-filter-status',
            valueKey: 'global-content-keyword-whitelist-filter-value',
        },
    },
}

// 动态信息提取
const selectorFns = {
    duration: (dyn: HTMLElement): SelectorResult => {
        const time = dyn
            .querySelector('.bili-dyn-card-video__cover-shadow .duration-time, .bili-dyn-card-video__duration')
            ?.textContent?.trim()
        return time ? convertTimeToSec(time) : undefined
    },
    title: (dyn: HTMLElement): SelectorResult => {
        return dyn.querySelector('.bili-dyn-card-video__title')?.textContent?.trim()
    },
    content: (dyn: HTMLElement): SelectorResult => {
        return Array.from(
            dyn.querySelectorAll(
                `.bili-dyn-content :is(
                    .dyn-card-opus__title,
                    .bili-rich-text__content > span:not(.bili-rich-text-module.at),
                    .dyn-card-opus__summary span
                )`,
            ),
        )
            .map((v) => v?.textContent?.trim())
            .filter((v) => v?.trim())
            .join('\n')
    },
    dynVideo: (dyn: HTMLElement): SelectorResult => {
        return !!dyn.querySelector('.bili-dyn-time')?.textContent?.includes('动态视频')
    },
    playback: (dyn: HTMLElement): SelectorResult => {
        return !!dyn.querySelector('.bili-dyn-time')?.textContent?.includes('直播回放')
    },
}

class DynamicFilterDynamic implements IMainFilter {
    target: HTMLElement | undefined
    private allPublishers = false

    // 黑名单
    dynUploaderFilter = uploaderFilter
    dynDurationFilter = new DynDurationFilter()
    dynVideoTitleFilter = new DynVideoTitleFilter()
    dynContentFilter = new DynContentFilter()
    dynDynVideoFilter = new DynDynVideoFilter()
    dynPlaybackFilter = new DynPlaybackFilter()
    // 白名单
    dynVideoTitleWhiteFilter = new DynVideoTitleWhiteFilter()
    dynContentWhiteFilter = new DynContentWhiteFilter()

    init() {
        // 黑名单
        this.dynUploaderFilter.load(refreshDynamicMain)
        this.dynDurationFilter.setParam(GM_getValue(GM_KEYS.black.duration.valueKey, 0))
        this.dynVideoTitleFilter.setParam(GM_getValue(GM_KEYS.black.title.valueKey, []))
        this.dynContentFilter.setParam(GM_getValue(GM_KEYS.black.content.valueKey, []))
        // 白名单
        this.dynVideoTitleWhiteFilter.setParam(GM_getValue(GM_KEYS.white.title.valueKey, []))
        this.dynContentWhiteFilter.setParam(GM_getValue(GM_KEYS.white.content.valueKey, []))
    }

    async check(mode?: 'full' | 'incr') {
        if (!this.target) {
            return
        }
        let revertAll = false
        if (!(
            this.dynUploaderFilter.isEnable ||
            this.dynDurationFilter.isEnable ||
            this.dynVideoTitleFilter.isEnable ||
            this.dynContentFilter.isEnable ||
            this.dynDynVideoFilter.isEnable ||
            this.dynPlaybackFilter.isEnable
        )) {
            revertAll = true
        }
        const timer = performance.now()

        // 切换全部动态与单个发布人时，即使卡片完全复用也必须重判。
        const allPublishers = !!this.target.querySelector('.bili-dyn-list-tabs')
        if (allPublishers !== this.allPublishers) {
            this.allPublishers = allPublishers
            mode = 'full'
        }

        // 提取元素
        let selector = `.bili-dyn-list__item`
        if (mode === 'incr') {
            selector += `:not([${config.filterVisitSign}])`
        }
        const dyns = Array.from(this.target.querySelectorAll<HTMLElement>(selector))
        if (!dyns.length) {
            return
        }
        if (revertAll) {
            dyns.forEach((v) => showEle(v, 'sign'))
            return
        }

        if (config.isDebugMode) {
            dyns.forEach((v) => {
                logger.debug(
                    [
                        `DynamicFilterDynamic`,
                        `hasUploaderUid: ${!!dynamicUid(v)}`,
                        `title: ${selectorFns.title(v)}`,
                        `duration: ${selectorFns.duration(v)}`,
                        `content: ${selectorFns.content(v)}`,
                        `shortVideo: ${selectorFns.dynVideo(v)}`,
                        `playback: ${selectorFns.playback(v)}`,
                    ].join('\n'),
                )
            })
        }

        // 筛掉未渲染节点 #318
        // 动态列表过长时部分节点内部未渲染就被检测标记导致漏筛
        const filteredDyns = dyns.filter((dyn) => !!dyn.querySelector('.bili-dyn-item__body, .bili-dyn-item__header'))

        // 构建黑白检测任务
        const blackPairs: SubFilterPair[] = []
        if (allPublishers && this.dynUploaderFilter.isEnable) {
            blackPairs.push([this.dynUploaderFilter, dynamicUid])
        }
        this.dynDurationFilter.isEnable && blackPairs.push([this.dynDurationFilter, selectorFns.duration])
        this.dynVideoTitleFilter.isEnable && blackPairs.push([this.dynVideoTitleFilter, selectorFns.title])
        this.dynContentFilter.isEnable && blackPairs.push([this.dynContentFilter, selectorFns.content])
        this.dynDynVideoFilter.isEnable && blackPairs.push([this.dynDynVideoFilter, selectorFns.dynVideo])
        this.dynPlaybackFilter.isEnable && blackPairs.push([this.dynPlaybackFilter, selectorFns.playback])
        const whitePairs: SubFilterPair[] = []
        this.dynVideoTitleWhiteFilter.isEnable && whitePairs.push([this.dynVideoTitleWhiteFilter, selectorFns.title])
        this.dynContentWhiteFilter.isEnable && whitePairs.push([this.dynContentWhiteFilter, selectorFns.content])

        // 检测
        const blackIdxSet = await coreCheck(
            filteredDyns,
            true,
            'sign',
            blackPairs,
            whitePairs,
            undefined,
            mode === 'full',
        )
        const time = (performance.now() - timer).toFixed(1)
        logger.debug(
            `DynamicFilterDynamic hide ${blackIdxSet.size} in ${filteredDyns.length} dyns, mode=${mode}, time=${time}`,
        )
    }

    checkFull() {
        this.check('full').catch((err) => {
            logger.error('DynamicFilterDynamic check full error', err)
        })
    }

    checkIncr() {
        this.check('incr').catch((err) => {
            logger.error('DynamicFilterDynamic check incr error', err)
        })
    }

    observe() {
        waitForEle(
            document,
            '.bili-dyn-home--member',
            (node: HTMLElement): boolean => node.className === 'bili-dyn-home--member',
        ).then((ele) => {
            if (!ele) {
                return
            }

            logger.debug('DynamicFilterDynamic target appear')
            this.target = ele
            this.checkFull()

            new MutationObserver((changes) => {
                // 列表可能先渲染正文，稍后才补齐发布人或动态 ID。仅重查发生变化的卡片。
                if (this.dynUploaderFilter.isEnable) {
                    for (const { target, addedNodes } of changes) {
                        if (target instanceof Element && !target.closest('.bili-dyn-content')) {
                            target.closest('.bili-dyn-list__item')?.removeAttribute(config.filterVisitSign)
                        }
                        // 节点可能在脱离列表期间更换了内容，重新插入时不沿用访问标记。
                        for (const node of addedNodes ?? []) {
                            if (!(node instanceof Element)) continue
                            if (node.matches('.bili-dyn-list__item')) node.removeAttribute(config.filterVisitSign)
                            const visited = node.querySelectorAll(`.bili-dyn-list__item[${config.filterVisitSign}]`)
                            for (const card of visited) card.removeAttribute(config.filterVisitSign)
                        }
                    }
                }
                this.checkIncr()
            }).observe(this.target, {
                childList: true,
                subtree: true,
                attributeFilter: ['href', 'data-uid', 'data-mid', 'data-did'],
            })
        })
    }
}

//==================================================================================================

const mainFilter = new DynamicFilterDynamic()
const refreshDynamicMain = () => mainFilter.checkFull()

const refreshUploaders = () => {
    refreshDynamicMain()
    refreshDynamicHeader()
}

export const dynamicFilterDynamicEntry = async () => {
    mainFilter.init()
    registerFeed('all', refreshDynamicMain)
    mainFilter.observe()
}

export const dynamicFilterDynamicGroups: Group[] = [
    {
        name: '动态发布人过滤',
        items: [
            {
                type: 'switch',
                id: uploaderStatusKey,
                name: '启用 动态发布人 UID 过滤 (右键单击用户名)',
                description: ['仅作用于全部动态和顶栏动态。首次启用后建议刷新，以便识别已加载的卡片。'],
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynUploaderFilter.enable()
                    refreshUploaders()
                },
                disableFn: () => {
                    mainFilter.dynUploaderFilter.disable()
                    refreshUploaders()
                },
            },
            mainFilter.dynUploaderFilter.editor(refreshUploaders),
        ],
    },
    {
        name: '动态内视频时长过滤',
        items: [
            {
                type: 'switch',
                id: GM_KEYS.black.duration.statusKey,
                name: '启用 时长过滤',
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynDurationFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynDurationFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'number',
                id: GM_KEYS.black.duration.valueKey,
                name: '设定最低时长（0~300s）',
                noStyle: true,
                minValue: 0,
                maxValue: 300,
                step: 1,
                defaultValue: 60,
                disableValue: 0,
                addonText: '秒',
                fn: (value: number) => {
                    mainFilter.dynDurationFilter.setParam(value)
                    mainFilter.checkFull()
                },
            },
        ],
    },
    {
        name: '动态内视频标题过滤',
        items: [
            {
                type: 'switch',
                id: GM_KEYS.black.title.statusKey,
                name: '启用 视频标题关键词过滤',
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynVideoTitleFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynVideoTitleFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'editor',
                id: GM_KEYS.black.title.valueKey,
                name: '编辑 视频标题关键词黑名单',
                editorTitle: '视频标题关键词 黑名单',
                editorDescription: [
                    '每行一个关键词或正则，不区分大小写、全半角',
                    '请勿使用过于激进的关键词或正则',
                    '正则默认 ius 模式，无需 flag，语法：/abc|\\d+/',
                ],
                saveFn: async () => {
                    mainFilter.dynVideoTitleFilter.setParam(GM_getValue(GM_KEYS.black.title.valueKey, []))
                    mainFilter.checkFull()
                },
            },
        ],
    },
    {
        name: '动态内容过滤',
        items: [
            {
                type: 'switch',
                id: GM_KEYS.black.content.statusKey,
                name: '启用 动态内容关键词过滤',
                description: ['不覆盖动态内视频标题'],
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynContentFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynContentFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'editor',
                id: GM_KEYS.black.content.valueKey,
                name: '编辑 动态内容关键词黑名单',
                editorTitle: '动态内容关键词 黑名单',
                editorDescription: [
                    '每行一个关键词或正则，不区分大小写、全半角',
                    '请勿使用过于激进的关键词或正则',
                    '正则默认 ius 模式，无需 flag，语法：/abc|\\d+/',
                ],
                saveFn: async () => {
                    mainFilter.dynContentFilter.setParam(GM_getValue(GM_KEYS.black.content.valueKey, []))
                    mainFilter.checkFull()
                },
            },
        ],
    },
    {
        name: '按类型过滤',
        items: [
            {
                type: 'switch',
                id: GM_KEYS.black.dynVideo.statusKey,
                name: '过滤 动态视频',
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynDynVideoFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynDynVideoFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'switch',
                id: GM_KEYS.black.playback.statusKey,
                name: '过滤 直播回放',
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynPlaybackFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynPlaybackFilter.disable()
                    mainFilter.checkFull()
                },
            },
        ],
    },
    {
        name: '白名单 免过滤',
        items: [
            {
                type: 'switch',
                id: GM_KEYS.white.title.statusKey,
                name: '启用 标题关键词白名单',
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynVideoTitleWhiteFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynVideoTitleWhiteFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'editor',
                id: GM_KEYS.white.title.valueKey,
                name: '编辑 标题关键词白名单',
                editorTitle: '标题关键词 白名单',
                editorDescription: [
                    '每行一个关键词或正则，不区分大小写、全半角',
                    '请勿使用过于激进的关键词或正则',
                    '正则默认 ius 模式，无需 flag，语法：/abc|\\d+/',
                ],
                saveFn: async () => {
                    mainFilter.dynVideoTitleWhiteFilter.setParam(GM_getValue(GM_KEYS.white.title.valueKey, []))
                    mainFilter.checkFull()
                },
            },
            {
                type: 'switch',
                id: GM_KEYS.white.content.statusKey,
                name: '启用 动态内容关键词白名单',
                description: ['不覆盖动态内视频标题'],
                noStyle: true,
                enableFn: () => {
                    mainFilter.dynContentWhiteFilter.enable()
                    mainFilter.checkFull()
                },
                disableFn: () => {
                    mainFilter.dynContentWhiteFilter.disable()
                    mainFilter.checkFull()
                },
            },
            {
                type: 'editor',
                id: GM_KEYS.white.content.valueKey,
                name: '编辑 动态内容关键词白名单',
                editorTitle: '动态内容关键词 白名单',
                editorDescription: [
                    '每行一个关键词或正则，不区分大小写、全半角',
                    '请勿使用过于激进的关键词或正则',
                    '正则默认 ius 模式，无需 flag，语法：/abc|\\d+/',
                ],
                saveFn: async () => {
                    mainFilter.dynContentWhiteFilter.setParam(GM_getValue(GM_KEYS.white.content.valueKey, []))
                    mainFilter.checkFull()
                },
            },
        ],
    },
]

// 右键菜单handler
export const dynamicFilterDynamicHandler: ContextMenuTargetHandler = (target: HTMLElement): FilterContextMenu[] => {
    if (!isPageDynamic()) {
        return []
    }
    const menus: FilterContextMenu[] = []
    const title = target.closest('.bili-dyn-title__text')
    const card = title?.closest<HTMLElement>('.bili-dyn-list__item')
    if (card && title && title === publisherTitle(card)) {
        mainFilter.dynUploaderFilter.addMenu(menus, dynamicUid(card), title.textContent?.trim(), refreshUploaders)
    }
    return menus
}
