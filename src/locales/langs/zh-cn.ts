const local: App.I18n.Schema = {
  system: {
    title: 'HSG项目管理辅助系统',
    updateTitle: '系统版本更新通知',
    updateContent: '检测到系统有新版本发布，是否立即刷新页面？',
    updateConfirm: '立即刷新',
    updateCancel: '稍后再说'
  },
  common: {
    action: '操作',
    add: '新增',
    addSuccess: '添加成功',
    backToHome: '返回首页',
    batchDelete: '批量删除',
    cancel: '取消',
    close: '关闭',
    check: '勾选',
    selectAll: '全选',
    expandColumn: '展开列',
    columnSetting: '列设置',
    config: '配置',
    confirm: '确认',
    save: '保存',
    delete: '删除',
    deleteSuccess: '删除成功',
    confirmDelete: '确认删除吗？',
    edit: '编辑',
    warning: '警告',
    error: '错误',
    index: '序号',
    keywordSearch: '请输入关键词搜索',
    logout: '退出登录',
    logoutConfirm: '确认退出登录吗？',
    lookForward: '敬请期待',
    modify: '修改',
    modifySuccess: '修改成功',
    noData: '无数据',
    operate: '操作',
    pleaseCheckValue: '请检查输入的值是否合法',
    refresh: '刷新',
    reset: '重置',
    search: '搜索',
    switch: '切换',
    tip: '提示',
    trigger: '触发',
    update: '更新',
    updateSuccess: '更新成功',
    userCenter: '个人中心',
    yesOrNo: {
      yes: '是',
      no: '否'
    }
  },
  request: {
    logout: '请求失败后登出用户',
    logoutMsg: '用户状态失效，请重新登录',
    logoutWithModal: '请求失败后弹出模态框再登出用户',
    logoutWithModalMsg: '用户状态失效，请重新登录',
    refreshToken: '请求的token已过期，刷新token',
    tokenExpired: 'token已过期'
  },
  theme: {
    themeDrawerTitle: '主题配置',
    tabs: {
      appearance: '外观',
      layout: '布局',
      general: '通用',
      preset: '预设'
    },
    appearance: {
      themeSchema: {
        title: '主题模式',
        light: '亮色模式',
        dark: '暗黑模式',
        auto: '跟随系统'
      },
      grayscale: '灰色模式',
      colourWeakness: '色弱模式',
      themeColor: {
        title: '主题颜色',
        primary: '主色',
        info: '信息色',
        success: '成功色',
        warning: '警告色',
        error: '错误色',
        followPrimary: '跟随主色'
      },
      themeRadius: {
        title: '主题圆角'
      },
      recommendColor: '应用推荐算法的颜色',
      recommendColorDesc: '推荐颜色的算法参照',
      preset: {
        title: '主题预设',
        apply: '应用',
        applySuccess: '预设应用成功',
        default: {
          name: '默认预设',
          desc: 'Soybean 默认主题预设'
        },
        dark: {
          name: '暗色预设',
          desc: '适用于夜间使用的暗色主题预设'
        },
        compact: {
          name: '紧凑型',
          desc: '适用于小屏幕的紧凑布局预设'
        },
        azir: {
          name: 'Azir的预设',
          desc: '是 Azir 比较喜欢的莫兰迪色系冷淡风'
        }
      }
    },
    layout: {
      layoutMode: {
        title: '布局模式',
        vertical: '左侧菜单模式',
        'vertical-mix': '左侧菜单混合模式',
        'vertical-hybrid-header-first': '左侧混合-顶部优先',
        horizontal: '顶部菜单模式',
        'top-hybrid-sidebar-first': '顶部混合-侧边优先',
        'top-hybrid-header-first': '顶部混合-顶部优先',
        vertical_detail: '左侧菜单布局，菜单在左，内容在右。',
        'vertical-mix_detail': '左侧双菜单布局，一级菜单在左侧深色区域，二级菜单在左侧浅色区域。',
        'vertical-hybrid-header-first_detail':
          '左侧混合布局，一级菜单在顶部，二级菜单在左侧深色区域，三级菜单在左侧浅色区域。',
        horizontal_detail: '顶部菜单布局，菜单在顶部，内容在下方。',
        'top-hybrid-sidebar-first_detail': '顶部混合布局，一级菜单在左侧，二级菜单在顶部。',
        'top-hybrid-header-first_detail': '顶部混合布局，一级菜单在顶部，二级菜单在左侧。'
      },
      tab: {
        title: '标签栏设置',
        visible: '显示标签栏',
        cache: '标签栏信息缓存',
        cacheTip: '离开页面后仍然保留标签栏信息',
        height: '标签栏高度',
        mode: {
          title: '标签栏风格',
          slider: '滑块风格',
          chrome: '谷歌风格',
          button: '按钮风格'
        },
        closeByMiddleClick: '鼠标中键关闭标签页',
        closeByMiddleClickTip: '启用后可以使用鼠标中键点击标签页进行关闭'
      },
      header: {
        title: '头部设置',
        height: '头部高度',
        breadcrumb: {
          visible: '显示面包屑',
          showIcon: '显示面包屑图标'
        }
      },
      sider: {
        title: '侧边栏设置',
        inverted: '深色侧边栏',
        width: '侧边栏宽度',
        collapsedWidth: '侧边栏折叠宽度',
        mixWidth: '混合布局侧边栏宽度',
        mixCollapsedWidth: '混合布局侧边栏折叠宽度',
        mixChildMenuWidth: '混合布局子菜单宽度',
        autoSelectFirstMenu: '自动选择第一个子菜单',
        autoSelectFirstMenuTip: '点击一级菜单时，自动选择并导航到第一个子菜单的最深层级'
      },
      footer: {
        title: '底部设置',
        visible: '显示底部',
        fixed: '固定底部',
        height: '底部高度',
        right: '底部居右'
      },
      content: {
        title: '内容区域设置',
        scrollMode: {
          title: '滚动模式',
          tip: '主题滚动仅 main 部分滚动，外层滚动可携带头部底部一起滚动',
          wrapper: '外层滚动',
          content: '主体滚动'
        },
        page: {
          animate: '页面切换动画',
          mode: {
            title: '页面切换动画类型',
            'fade-slide': '滑动',
            fade: '淡入淡出',
            'fade-bottom': '底部消退',
            'fade-scale': '缩放消退',
            'zoom-fade': '渐变',
            'zoom-out': '闪现',
            none: '无'
          }
        },
        fixedHeaderAndTab: '固定头部和标签栏'
      }
    },
    general: {
      title: '通用设置',
      watermark: {
        title: '水印设置',
        visible: '显示全屏水印',
        text: '自定义水印文本',
        enableUserName: '启用用户名水印',
        enableTime: '显示当前时间',
        timeFormat: '时间格式'
      },
      multilingual: {
        title: '多语言设置',
        visible: '显示多语言按钮'
      },
      globalSearch: {
        title: '全局搜索设置',
        visible: '显示全局搜索按钮'
      }
    },
    configOperation: {
      copyConfig: '复制配置',
      copySuccessMsg: '复制成功，请替换 src/theme/settings.ts 中的变量 themeSettings',
      resetConfig: '重置配置',
      resetSuccessMsg: '重置成功'
    }
  },
  route: {
    login: '登录',
    403: '无权限',
    404: '页面不存在',
    500: '服务器错误',
    'iframe-page': '外链页面',
    home: '首页',
    'project-manage': '项目管理',
    'project-manage_bug-manage': '缺陷管理',
    'project-manage_task-monitor': '成员任务监控',
    'project-manage_project-plan': '项目主计划',
    'project-manage_bug-manage_failed-bug': '失败缺陷管理',
    'project-manage_bug-manage_bug-review': '待分析失败缺陷',
    'project-manage_bug-manage_bug-assign': '缺陷批量指派',
    'project-manage_bug-manage_bug-dashboard': '缺陷看板',
    'schedule-manage': '定时任务',
    'schedule-manage_scheduler-job': '定时任务清单',
    'schedule-manage_script-manage': '脚本管理',
    dept: '部门管理',
    dept_skill: '技能画像',
    dept_skill_dashboard: '技能看板',
    dept_skill_maintain: '人员技能维护',
    dept_skill_library: '技能库管理',
    dept_skill_compare: '团队对比',
    dept_skill_department: '部门维护',
    dept_skill_setting: '技能设置',
    document: '文档',
    document_project: '项目文档',
    'document_project-link': '项目文档(外链)',
    document_video: '视频教程',
    document_vue: 'Vue文档',
    document_vite: 'Vite文档',
    document_unocss: 'UnoCSS文档',
    document_naive: 'Naive UI文档',
    'document_pro-naive': 'Pro Naive UI文档',
    document_antd: 'Ant Design Vue文档',
    document_alova: 'Alova文档',
    'user-center': '个人中心',
    about: '关于',
    function: '系统功能',
    alova: 'alova示例',
    alova_request: 'alova请求',
    alova_scenes: '场景化请求',
    'pro-naive': 'Pro Naive UI 示例',
    'pro-naive_form': '表单',
    'pro-naive_form_basic': '基础表单',
    'pro-naive_form_query': '查询表单',
    'pro-naive_form_step': '分步表单',
    'pro-naive_table': '表格',
    'pro-naive_table_remote': '远程加载',
    'pro-naive_table_row-edit': '行编辑',
    function_tab: '标签页',
    'function_multi-tab': '多标签页',
    'function_hide-child': '隐藏子菜单',
    'function_hide-child_one': '隐藏子菜单',
    'function_hide-child_two': '菜单二',
    'function_hide-child_three': '菜单三',
    function_request: '请求',
    'function_toggle-auth': '切换权限',
    'function_super-page': '超级管理员可见',
    manage: '系统管理',
    manage_user: '用户管理',
    'manage_user-detail': '用户详情',
    manage_role: '角色管理',
    manage_menu: '菜单管理',
    'manage_online-update': '系统在线升级',
    'multi-menu': '多级菜单',
    'multi-menu_first': '菜单一',
    'multi-menu_first_child': '菜单一子菜单',
    'multi-menu_second': '菜单二',
    'multi-menu_second_child': '菜单二子菜单',
    'multi-menu_second_child_home': '菜单二子菜单首页',
    exception: '异常页',
    exception_403: '403',
    exception_404: '404',
    exception_500: '500',
    plugin: '插件示例',
    plugin_copy: '剪贴板',
    plugin_charts: '图表',
    plugin_charts_echarts: 'ECharts',
    plugin_charts_antv: 'AntV',
    plugin_charts_vchart: 'VChart',
    plugin_editor: '编辑器',
    plugin_editor_quill: '富文本编辑器',
    plugin_editor_markdown: 'MD 编辑器',
    plugin_icon: '图标',
    plugin_map: '地图',
    plugin_print: '打印',
    plugin_swiper: 'Swiper',
    plugin_video: '视频',
    plugin_barcode: '条形码',
    plugin_pinyin: '拼音',
    plugin_excel: 'Excel',
    plugin_pdf: 'PDF 预览',
    plugin_gantt: '甘特图',
    plugin_gantt_dhtmlx: 'dhtmlxGantt',
    plugin_gantt_vtable: 'VTableGantt',
    plugin_typeit: '打字机',
    plugin_tables: '表格',
    plugin_tables_vtable: 'VTable'
  },
  page: {
    deptSkill: {
      common: {
        dept: '部门',
        deptPlaceholder: '请选择部门',
        position: '岗位',
        positionPlaceholder: '请选择岗位',
        keywordPlaceholder: '姓名 / 工号 / 岗位',
        status: '状态',
        statusEnable: '启用',
        statusDisable: '停用',
        empNo: '工号',
        empName: '姓名',
        hireDate: '入职日期',
        email: '邮箱',
        phone: '电话',
        remark: '备注',
        updateTime: '最近更新时间',
        category: '技能类别',
        categoryPlaceholder: '请选择类别',
        skillName: '技能名称',
        skillNamePlaceholder: '请输入技能名称',
        description: '描述',
        sort: '排序',
        level: '熟练度',
        certified: '获得认证',
        certName: '认证名称',
        employeeCount: '覆盖人数',
        deptCount: '直属员工数',
        skillCount: '技能数',
        avgLevel: '平均熟练度'
      },
      dashboard: {
        headcount: '在职人数',
        coverageRate: '技能覆盖率',
        toImproveCount: '待提升技能',
        heatmap: '员工×技能热力图',
        heatmapTip: '点击行前往人员技能维护',
        radar: '部门平均与目标',
        topSkills: 'Top10 技能（按掌握人数）',
        distribution: '技能类别分布',
        gaps: '技能缺口预警',
        expertInfo: '专家 {expertCount} / 要求 {minExperts}',
        needTraining: '急需培养',
        suggestTraining: '建议优先培养',
        export: '导出 CSV',
        exportSuccess: '导出成功',
        unevaluated: '未评估',
        masteredPeople: '{count} 人掌握'
      },
      maintain: {
        employeeList: '员工列表',
        addEmployee: '新增员工',
        editEmployee: '编辑员工',
        deleteEmployeeTip: '删除员工将同时删除其全部技能评估，确定删除？',
        infoCard: '员工信息',
        deptPath: '部门路径',
        skillTable: '技能清单',
        addSkill: '添加技能',
        addSkillTitle: '添加技能',
        addSkillPlaceholder: '按类别选择技能',
        addSkillEmpty: '该员工已拥有全部技能，可先到技能库中新增',
        remove: '移除',
        updatedBy: '最近更新',
        unsaved: '有未保存的修改',
        saveTip: '保存成功：新增 {inserted} / 修改 {updated} / 删除 {deleted}',
        leaveConfirm: '当前有未保存的修改，离开将丢失这些改动，确定离开？',
        radar: '类别雷达',
        radarSelf: '本人',
        radarDept: '部门平均',
        radarTarget: '目标等级',
        selectTip: '请选择左侧员工查看技能画像'
      },
      library: {
        categories: '技能类别',
        skills: '技能列表',
        addCategory: '新增类别',
        editCategory: '编辑类别',
        categoryName: '类别名称',
        addSkill: '新增技能',
        editSkill: '编辑技能',
        deleteCategoryTip: '确定删除该类别？',
        deleteSkillTip: '将同时删除 {n} 条员工评估记录，确定删除？'
      },
      compare: {
        filterTitle: '对比条件',
        summary: '部门汇总',
        targetLevel: '目标等级',
        headcount: '人数',
        noData: '无数据'
      },
      department: {
        deptName: '部门名称',
        deptNamePlaceholder: '请输入部门名称',
        parentDept: '上级部门',
        parentTop: '顶级部门',
        employeeCount: '直属员工数',
        addTop: '新增顶级部门',
        addChild: '新增子部门',
        deleteTip: '确定删除该部门？',
        searchPlaceholder: '搜索部门名称'
      },
      setting: {
        card: '指标参数',
        targetLevel: '目标等级',
        expertLevel: '专家等级',
        gapAlertMinExperts: '缺口预警人数',
        masteredLevel: '掌握等级',
        updateBy: '最近修改人',
        updateTime: '最近修改时间'
      }
    },
    login: {
      common: {
        loginOrRegister: '登录 / 注册',
        userNamePlaceholder: '请输入用户名',
        phonePlaceholder: '请输入手机号',
        codePlaceholder: '请输入验证码',
        passwordPlaceholder: '请输入密码',
        confirmPasswordPlaceholder: '请再次输入密码',
        codeLogin: '验证码登录',
        confirm: '确定',
        back: '返回',
        validateSuccess: '验证成功',
        loginSuccess: '登录成功',
        welcomeBack: '欢迎回来，{userName} ！'
      },
      pwdLogin: {
        title: '密码登录',
        rememberMe: '记住我',
        forgetPassword: '忘记密码？',
        register: '注册账号',
        otherAccountLogin: '其他账号登录',
        otherLoginMode: '其他登录方式',
        superAdmin: '超级管理员',
        admin: '管理员',
        user: '普通用户'
      },
      codeLogin: {
        title: '验证码登录',
        getCode: '获取验证码',
        reGetCode: '{time}秒后重新获取',
        sendCodeSuccess: '验证码发送成功',
        imageCodePlaceholder: '请输入图片验证码'
      },
      register: {
        title: '注册账号',
        agreement: '我已经仔细阅读并接受',
        protocol: '《用户协议》',
        policy: '《隐私权政策》'
      },
      resetPwd: {
        title: '重置密码'
      },
      bindWeChat: {
        title: '绑定微信'
      }
    },
    about: {
      title: '关于',
      introduction: `SoybeanAdmin 是一个优雅且功能强大的后台管理模板，基于最新的前端技术栈，包括 Vue3, Vite7, TypeScript, Pinia 和 UnoCSS。它内置了丰富的主题配置和组件，代码规范严谨，实现了自动化的文件路由系统。此外，它还采用了基于 ApiFox 的在线Mock数据方案。SoybeanAdmin 为您提供了一站式的后台管理解决方案，无需额外配置，开箱即用。同样是一个快速学习前沿技术的最佳实践。`,
      projectInfo: {
        title: '项目信息',
        version: '版本',
        latestBuildTime: '最新构建时间',
        githubLink: 'Github 地址',
        previewLink: '预览地址'
      },
      prdDep: '生产依赖',
      devDep: '开发依赖'
    },
    home: {
      branchDesc:
        '为了方便大家开发和更新合并，我们对main分支的代码进行了精简，只保留了首页菜单，其余内容已移至example分支进行维护。预览地址显示的内容即为example分支的内容。',
      greeting: '早安，{userName}, 今天又是充满活力的一天!',
      weatherDesc: '今日多云转晴，20℃ - 25℃!',
      projectCount: '项目数',
      todo: '待办',
      message: '消息',
      downloadCount: '下载量',
      registerCount: '注册量',
      schedule: '作息安排',
      study: '学习',
      work: '工作',
      rest: '休息',
      entertainment: '娱乐',
      visitCount: '访问量',
      turnover: '成交额',
      dealCount: '成交量',
      projectNews: {
        title: '项目动态',
        moreNews: '更多动态',
        desc1: 'Soybean 在2021年5月28日创建了开源项目 soybean-admin!',
        desc2: 'Yanbowe 向 soybean-admin 提交了一个bug，多标签栏不会自适应。',
        desc3: 'Soybean 准备为 soybean-admin 的发布做充分的准备工作!',
        desc4: 'Soybean 正在忙于为soybean-admin写项目说明文档！',
        desc5: 'Soybean 刚才把工作台页面随便写了一些，凑合能看了！'
      },
      creativity: '创意'
    },
    function: {
      tab: {
        tabOperate: {
          title: '标签页操作',
          addTab: '添加标签页',
          addTabDesc: '跳转到关于页面',
          closeTab: '关闭标签页',
          closeCurrentTab: '关闭当前标签页',
          closeAboutTab: '关闭"关于"标签页',
          addMultiTab: '添加多标签页',
          addMultiTabDesc1: '跳转到多标签页页面',
          addMultiTabDesc2: '跳转到多标签页页面(带有查询参数)'
        },
        tabTitle: {
          title: '标签页标题',
          changeTitle: '修改标题',
          change: '修改',
          resetTitle: '重置标题',
          reset: '重置'
        }
      },
      multiTab: {
        routeParam: '路由参数',
        backTab: '返回 function_tab'
      },
      toggleAuth: {
        toggleAccount: '切换账号',
        authHook: '权限钩子函数 `hasAuth`',
        superAdminVisible: '超级管理员可见',
        adminVisible: '管理员可见',
        adminOrUserVisible: '管理员和用户可见'
      },
      request: {
        repeatedErrorOccurOnce: '重复请求错误只出现一次',
        repeatedError: '重复请求错误',
        repeatedErrorMsg1: '自定义请求错误 1',
        repeatedErrorMsg2: '自定义请求错误 2'
      }
    },
    alova: {
      scenes: {
        captchaSend: '发送验证码',
        autoRequest: '自动请求',
        visibilityRequestTips: '浏览器窗口切换自动请求数据',
        pollingRequestTips: '每3秒自动请求一次',
        networkRequestTips: '网络重连后自动请求',
        refreshTime: '更新时间',
        startRequest: '开始请求',
        stopRequest: '停止请求',
        requestCrossComponent: '跨组件触发请求',
        triggerAllRequest: '手动触发所有自动请求'
      }
    },
    projectManage: {
      failedBug: {
        bugList: '缺陷列表',
        pendingAnalysisList: '待分析列表',
        hasAnalysis: '是否已有分析',
        bugId: 'Bug ID',
        bugTitle: 'Bug标题',
        bugCurrentStatus: '缺陷当前状态',
        bugCreateTime: '缺陷创建时间',
        bugLastResolver: '缺陷最后解决人',
        bugQa: '缺陷QA人员',
        review: '评审',
        projectId: '项目编号',
        testFailDate: '复测失败日期',
        bugReviewStatus: '缺陷审阅状态',
        reviewStatus: {
          reviewed: '已审阅',
          notReviewed: '未评审'
        },
        comment: {
          title: '缺陷点评',
          addComment: '分析',
          seqNo: 'BUG 序号',
          commentDate: '点评时间',
          commentedBy: '点评人',
          failureReasonCategory: '失败原因分类',
          failureReason: '失败原因',
          isCausedByFixing: '修复质量导致',
          reasonRequired: '失败原因为必填项',
          suggestion: '改进建议',
          category: {
            '1': '没有完整看完所有问题',
            '12': '提出新需求',
            '2': '没有在UAT环境做QA',
            '3': 'UI优化非功能性',
            '4': '不同机型的兼容性',
            '5': '补充提出其他独立问题',
            '6': '复测不全面',
            '7': '问题没有完全修复',
            '8': '解释性问题',
            '9': '解释后才第一次真正提出问题',
            '10': '双方的发版协调',
            '11': '版本问题'
          }
        }
      },
      bugDashboard: {
        title: '缺陷看板',
        bannerLead: '示例数据，接入本系统后端后替换',
        bannerText:
          '统计时点为 2026年11月24日，共 108 条缺陷，时间跨度约 6 周（2026-10-13 至 2026-11-24）。模块、人员和标题均为演示用，不代表实际项目进度。',
        overview: '总览',
        overviewHint:
          '按当前筛选看激活、超期和修复效率。SLA 为 S1 超过 1 天、S2 超过 3 天、S3 超过 5 天、S4 超过 10 天即视为超期。',
        advice: '跟进建议',
        kpiActive: '激活缺陷总数',
        kpiOpen: '未关闭',
        kpiToday: '今日新增 / 解决',
        kpiTodayHint: '按创建日与解决日',
        kpiHigh: '严重未关闭',
        kpiHighHint: 'S1/S2 且尚未关闭',
        kpiOverdue: '超期未处理',
        kpiOverdueHint: '仅统计仍为激活的缺陷',
        kpiAvg: '平均修复时长',
        kpiAvgHint: '基于已解决或已关闭',
        kpiAvgEmpty: '尚无已修复样本',
        kpiReopen: '重新激活率',
        kpiReopenEmpty: '尚无可计算样本',
        trend: '新增与修复趋势',
        trendCaption: '开口变大=修复跟不上，开口收窄=正在收敛。',
        cumNew: '累计新增',
        cumRes: '累计解决',
        backlog: '未关闭积压',
        dailyNet: '每日净增',
        distribution: '分布',
        bySeverity: '按严重程度',
        byStatus: '按状态',
        byModule: '按模块',
        owners: '责任人排行',
        ownersCaption: '按超期数量排列，超期最多的人排在第一位。激活缺陷归厂商开发，已解决待验证的归银行测试。',
        owner: '责任人',
        role: '角色',
        open: '未关闭',
        overdue: '其中超期',
        avgAge: '平均账龄',
        reopened: '重新激活',
        aging: '账龄分布',
        agingCaption: '仅统计当前激活的缺陷，按本轮激活天数分桶，并按严重程度叠加。',
        list: '超期与高危清单',
        listCaption: '超期账龄用红色标出。点击催办可复制一段可直接发给责任人的中文提醒。',
        copy: '催办',
        copied: '已复制',
        copyFail: '复制失败，请手动复制下方文案。',
        reset: '重置筛选',
        project: '项目',
        projectPlaceholder: '请选择项目',
        module: '模块',
        severity: '严重程度',
        assignee: '指派给',
        dateRange: '日期范围',
        allModules: '全部模块',
        allAssignees: '全部责任人',
        sort: '排序',
        connect: '接入真实数据',
        connectStep1Title: '由本系统后端取数',
        connectStep1:
          '前端只调用已有 request 实例的 /projectManage/bugDashboard/getBugList，由后端向禅道取数。不要在浏览器里直连禅道 REST，也不要新建独立请求实例。',
        connectStep2Title: '替换本页示例数据',
        connectStep2:
          '将 VITE_BUG_DASHBOARD_USE_MOCK 设为 N，用后端快照替换 mock。本页只做展示和生成催办文案，不要调用指派、审阅等写接口。',
        connectStep3Title: '定时刷新',
        connectStep3: '建议每个工作日更新一次，用顶部筛选看项目、模块、严重程度、责任人和日期范围，直接用于站会跟进。'
      },
      projectPlan: {
        title: '项目主计划',
        common: {
          cancel: '取消',
          save: '保存',
          delete: '删除',
          edit: '编辑',
          confirm: '确认',
          confirmDelete: '确认删除',
          done: '操作成功',
          retry: '重试',
          filterBar: '筛选与工具',
          collapse: '收起',
          expand: '展开'
        },
        view: { table: '计划表', gantt: '甘特图', kanban: '看板' },
        zoom: { day: '天', week: '周', month: '月', quarter: '季', year: '年' },
        filter: { project: '项目', plan: '计划', milestone: '里程碑', owner: '负责人', all: '全部' },
        metric: {
          milestones: '里程碑',
          tasks: '任务',
          done: '已完成 / 总数',
          est: '预估工时',
          actual: '实际工时',
          variance: '偏差',
          overdue: '超期'
        },
        toggle: { strictDependency: '严格依赖', strictAdminOnly: '仅管理员可修改' },
        baseline: {
          select: '对比基线',
          none: '不对比基线',
          overlay: '叠加基线',
          save: '保存为基线版本',
          namePlaceholder: '基线名称（可选）',
          saved: '已保存基线 {label} {name}'
        },
        action: {
          addPlan: '新建计划',
          renamePlan: '重命名',
          deletePlan: '删除计划',
          addMilestone: '添加里程碑',
          addTask: '添加任务',
          export: '导出 Excel',
          fullscreen: '全屏',
          exitFullscreen: '退出全屏'
        },
        override: {
          title: '管理员越权操作',
          reason: '越权原因',
          confirm: '确认越权',
          hint: '原因将写入操作日志',
          actionText: '将把 {code} 从「{from}」改为「{to}」',
          success: '已变更（管理员越权）'
        },
        log: { title: '状态变更记录', empty: '暂无状态变更记录', overrideTag: '越权' },
        worklog: {
          title: '工时登记',
          add: '登记',
          date: '日期',
          hours: '工时（h）',
          note: '说明',
          empty: '暂无工时记录',
          saved: '已保存工时记录',
          deleteConfirm: '确定删除这条工时记录吗？'
        },
        compare: {
          title: '基线对比',
          titleSuffix: '对比基线',
          kind: '类型',
          code: '编号',
          name: '名称',
          bStart: '基线开始',
          cStart: '当前开始',
          dStart: '开始偏移',
          bEnd: '基线结束',
          cEnd: '当前结束',
          dEnd: '结束偏移',
          bEst: '基线预估',
          cEst: '当前预估',
          dEst: '预估变化',
          actual: '当前实际',
          new: '新增',
          removed: '删除',
          changed: '变更',
          same: '未变',
          summary: '新增 {added} · 删除 {removed} · 变更 {changed} · 未变 {same}',
          dayUnit: '天'
        },
        status: {
          wait: '未开始',
          doing: '进行中',
          pause: '已暂停',
          done: '待验收',
          closed: '已完成',
          cancel: '已取消'
        },
        msStatus: { pending: '未开始', active: '进行中', achieved: '已达成', delayed: '延期' },
        refStatus: {
          allDone: '任务全部完成',
          allCancel: '任务全部取消',
          partial: '任务进行中',
          notStarted: '任务未开始'
        },
        empty: {
          noProject: '还没有可用项目',
          noPlan: '该项目还没有主计划',
          pickPlan: '请先选择一份计划',
          noMembers: '该项目暂无团队成员，无法指定负责人',
          noMilestone: '还没有里程碑，先添加一个里程碑',
          noTask: '暂无任务',
          noMatch: '当前筛选下没有数据'
        },
        rule: {
          badFlow: '「{from}」不能直接变为「{to}」',
          depBlocked: '前置任务未完成：{tasks}，暂不能开始',
          linkedProgress: '进度联动为 ',
          linkedStatus: '状态联动为「{status}」',
          formIncomplete: '请完整填写任务信息',
          deleteTaskHint: '删除后将清理其他任务对它的前置引用及其工时记录'
        },
        table: {
          item: '里程碑 / 任务',
          milestone: '里程碑',
          owner: '负责人',
          start: '开始',
          end: '结束',
          hours: '实际 / 预估（偏差）',
          progress: '进度',
          status: '状态',
          priority: '优先级',
          preds: '前置任务',
          overdue: '超期',
          actions: '操作'
        },
        ms: {
          dueDate: '截止日期',
          deleteConfirm: '确定删除该里程碑吗？',
          deleteCascade: '将同时删除其下 {count} 个任务及其工时、依赖，且不可恢复'
        },
        plan: {
          deleteConfirm: '将删除该计划下的全部里程碑、任务、工时、基线与日志，且不可恢复',
          namePlaceholder: '请填写计划名称'
        },
        sheet: { tasks: '任务清单', gantt: '甘特图', compare: '基线对比', days: '工期', progress: '进度%' },
        gantt: {
          today: '今天',
          hint: '拖动条形可改日期；从条形端点拖到另一条形可建立前置关系；点击里程碑行可编辑',
          baselineHint: '灰色细条为所选基线版本的计划起止'
        },
        overdue: { yes: '超期' },
        err: {
          generic: '操作失败，请重试',
          loadFail: '数据加载失败',
          E7001: '无权限执行该操作',
          E7002: '参数不合法',
          E7003: '数据已被他人修改，请刷新后重试',
          E7004: '记录不存在或已被删除',
          E7101: '当前状态不能直接变为该状态',
          E7102: '前置任务未完成，暂不能开始',
          E7103: '请填写越权原因',
          E7104: '前置关系存在循环或跨计划',
          E7105: '该里程碑下仍有任务，请确认级联删除',
          E7106: '结束日期不能早于开始日期',
          E7201: '工时不合法',
          E7202: '无权操作该工时记录'
        },
        export: {
          noData: '当前筛选下没有可导出的数据',
          success: '已导出 Excel',
          fail: '导出失败，请重试或更换浏览器',
          date: '导出日期 ',
          filterLabel: '筛选：',
          zoomLabel: '甘特粒度：',
          tooManyColumns: '当前粒度列数过多，建议改用周/月粒度'
        },
        form: {
          name: '任务名称',
          nameRequired: '请填写任务名称',
          milestone: '所属里程碑',
          owner: '负责人',
          dates: '开始 / 结束',
          estHours: '预估工时（h）',
          progress: '进度（%）',
          status: '状态',
          preds: '前置任务',
          priority: '优先级'
        }
      }
    },
    scheduleManage: {
      schedulerJob: {
        jobName: '任务名称',
        scriptName: '脚本名',
        description: '任务描述',
        period: '执行周期',
        periodType: '周期类型',
        periodInterval: '周期间隔',
        frequency: '频率',
        logLevel: '日志级别',
        periodUnit: {
          second: '秒',
          minute: '分钟',
          hour: '小时',
          day: '天',
          week: '周',
          month: '月',
          quarter: '季度',
          year: '年'
        },
        firstRun: '首次执行',
        firstRunDate: '首次执行时间',
        firstRunTime: '首次执行时刻',
        lastRun: '最近执行',
        lastRunStatus: '最近执行状态',
        createBy: '创建人',
        createTime: '创建时间',
        updateBy: '更新人',
        updateTime: '更新时间',
        detail: '详情',
        addJob: '新增定时任务',
        editJob: '编辑定时任务',
        deleteConfirm: '确认删除该定时任务',
        enabled: '启用状态',
        enabledOn: '已启用',
        enabledOff: '已停用',
        running: '运行状态',
        runningTrue: '运行中',
        runningFalse: '空闲',
        start: '启动',
        stop: '停止',
        runLog: '运行日志',
        triggerType: '触发方式',
        triggerManual: '手动',
        triggerScheduled: '定时',
        logStatus: '执行状态',
        statusSuccess: '成功',
        statusFailed: '失败',
        statusNone: '未运行',
        startTime: '开始时间',
        endTime: '结束时间',
        output: '输出',
        download: '下载完整日志',
        noLogFileTip: '该记录的日志文件已不存在（保留期外或引擎改造前），以下为列表中的输出摘要',
        totalLines: '总行数',
        scrollUpTip: '向上滚动加载更早日志',
        loadEarlier: '加载更早',
        pollingTip: '自动加载新日志（3 秒）',
        loadingMore: '加载中...'
      },
      scriptManage: {
        scriptName: '脚本名',
        scriptPath: '脚本路径',
        scriptPathPlaceholder: '仓库相对路径，如 app/schedulerJob/xxx/jobs/xxx.py',
        uploadScript: '上传脚本',
        selectFile: '选择文件',
        uploadTip: '仅支持 .py 文件',
        description: '脚本描述',
        paramCount: '参数个数',
        params: '入参定义',
        paramRequired: '入参定义：添加的每一行，参数名/参数说明/参数类型均为必填（不需要的行请删除）',
        paramName: '参数名',
        paramDescription: '参数说明',
        paramType: '参数类型',
        optional: '可选',
        mandatory: '必填',
        defaultValue: '默认值',
        createBy: '创建人',
        createTime: '创建时间',
        updateBy: '更新人',
        updateTime: '更新时间',
        detail: '详情',
        addScript: '新增脚本',
        editScript: '编辑脚本',
        deleteConfirm: '确认删除该脚本'
      }
    },
    proNaive: {
      form: {
        basic: {
          title: '基础示例',
          appName: '应用名称',
          appStatus: '应用状态',
          createTime: '创建时间',
          responseDate: '响应日期',
          specificationInfo: '规格信息',
          specificate: '规格',
          specificationName: '规格名',
          specificationValue: '规格值',
          specificationColorRed: '红',
          specificationColorOrange: '橙',
          addSpecificateItem: '添加规格项',
          fillValue: '填充值',
          reset: '重置',
          submit: '提交',
          add: '新建',
          delete: '删除',
          color: '颜色',
          normal: '正常',
          anomaly: '异常'
        },
        query: {
          title1: '查询表单，默认展开',
          title2: '查询表单，默认折叠，折叠时保留2行',
          appName: '应用名称',
          appStatus: '应用状态',
          createTime: '创建时间',
          responseDate: '响应日期',
          endDate: '结束日期',
          field: '字段'
        },
        step: {
          title: '分步表单',
          step1: {
            title: '表单1',
            field: '表单1字段',
            nextStep: '下一步'
          },
          step2: {
            title: '表单2',
            field: '表单2字段',
            prevStep: '上一步',
            submit: '提交'
          }
        }
      },
      table: {
        remote: {
          filterCondition: '筛选条件',
          name: '名称',
          createTime: '创建时间',
          responseTime: '响应时间',
          title: '远程加载',
          replicableText: '可复制文本',
          tags: 'tags',
          dateFormatting: '日期格式化',
          image: '图片'
        },
        rowEdit: {
          title: '编辑表格',
          reset: '重置',
          submit: '提交',
          edit: '编辑',
          delete: '删除',
          save: '保存',
          task: '任务',
          score: '评分',
          time: '时间',
          name: '名称',
          action: '操作'
        }
      }
    },
    manage: {
      onlineUpdate: {
        title: '系统在线升级',
        overview: {
          title: '状态总览',
          frontTarget: '前端目标',
          distKind: 'dist 类型（已确认）',
          frontVersion: '当前前端版本',
          staticService: '静态服务',
          backDir: '后端目录',
          backCommit: '当前 commit',
          omsService: 'oms 服务',
          updaterUnit: 'updater 单元',
          running: '运行中（pm2 / serve :4000）',
          restarting: '重启中',
          notRunning: '未运行',
          notConfigured: '未配置',
          standby: '待命（oneshot）'
        },
        mutex: {
          idleTitle: '互斥锁空闲',
          idleBody: '前端发布与后端更新共用一把全局锁；任何一方运行时，另一方的按钮会被禁用。',
          busyTitle: '互斥锁已被占用',
          busyBody: '{operator} 正在执行「{type}」，开始于 {startedAt}。另一类更新按钮已禁用，避免两边同时动文件。',
          typeFrontend: '前端发布',
          typeBackend: '后端更新'
        },
        layoutError: '启动/布局校验失败：{msg}。写操作已禁用；oms 本身仍可运行',
        front: {
          title: '前端更新',
          sourceFolder: '选择文件夹 / 多文件（自动压缩）',
          sourceZip: '选择 zip（不重复压缩）',
          dropHint: '将 zip 或文件夹拖到此处，或点击选择。已是 zip 将直接校验上传；文件夹会在浏览器内压缩后再上传。',
          ignoreMap: '忽略 *.map（减小体积；若发布需要 sourcemap 则关闭）',
          rejectReserved:
            '上传包不能包含 Soybean-backend、tempFile、uploadFile、updater、dist_releases（这些是服务器上与 dist 并列的目录）。',
          processing: '处理中…',
          compress: '浏览器端压缩',
          compressProgress: 'fflate 流式压缩（Web Worker）：{done} / {total} 个文件',
          compressDone: '{count} 个文件：{raw} → {zip}，节省 {pct}%（压缩比 {ratio}×）',
          compressSkip: '已是 zip，跳过压缩，直接计算 sha256',
          sha256: 'sha256',
          hashing: '校验中…（HTTP 环境使用 @noble/hashes 增量计算）',
          hashDone: '校验完成：{hash}',
          hashWait: '等待压缩完成',
          upload: '分片上传',
          chunkOk: '分片 {done} / {total} 已确认（2MB，并发 3）',
          chunkRetry: '分片 {index} 失败，自动重试 {retried}/3 后成功',
          uploadDone: '上传完成，后端预检通过',
          uploadWait: '等待',
          uploadPaused: '上传失败已暂停；重新选择同一文件可从已传分片续传',
          speed: '速度 {speed}，剩余约 {eta}',
          retryCount: '已重试 {count} 次',
          resume: '继续',
          precheckColItem: '后端预检项',
          precheckColResult: '结果',
          precheckColNote: '说明',
          precheckMagic: 'zip 魔数与大小',
          precheckSha: 'sha256 一致',
          precheckIndex: '含 index.html 且资源引用完整',
          precheckReserved: '不含保留名',
          precheckDisk: '磁盘空间',
          precheckLayout: 'dist 布局校验（启动时）',
          publish: '发布',
          publishing: '发布中…',
          reselect: '重新选择文件',
          progressTitle: '发布进度',
          statusLabel: '状态',
          okTitle: '发布成功',
          okBody:
            '新版本已生效，请强制刷新页面；工程已有的新版本检测会同时提示其他在线用户。若接口提示静态服务未跟随软链接，另显示需要人工 pm2 restart（后端不执行）。',
          rollbackTitle: '已自动切回旧版本',
          rollbackBody: '验证没有通过，线上仍是上一版；错误码 E6206。',
          failTitle: '发布失败'
        },
        frontPrecheck: {
          magic: 'zip 魔数与大小',
          sha: 'sha256 一致',
          index: '含 index.html 且资源引用完整',
          reserved: '不含保留名',
          disk: '磁盘空间',
          layout: 'dist 布局校验（启动时）'
        },
        back: {
          title: '后端更新',
          colIndex: '序',
          colKind: '类别',
          colCmd: '命令',
          optFetchFirst: '先执行 git fetch origin（建议开启；默认关）',
          optKeepLocalConfig: '保留服务器本地配置，reset 后恢复（建议）',
          optAutoRollback: '失败时自动回滚（建议）',
          optFetchHint:
            '不开 fetch 时，② 重置到的是服务器上旧的本地 origin/main 引用，之后才由 ③ 追到最新；开启后先 fetch 再 reset，中间状态更干净。',
          recheck: '重新预检',
          precheckColItem: '预检项',
          precheckColResult: '结果',
          precheckColNote: '说明',
          precheckRepo: '后端目录是 git 仓库，路径正确',
          precheckCopy: 'updater 运行副本',
          precheckUnit: 'systemd 单元 / sudoers',
          precheckVersion: 'updater 版本',
          precheckRepoScript: '仓库中存在 tools/online_updater/online_updater.py',
          precheckParentWritable: 'hbs 对 /app/hbs/oms 可写',
          precheckCreds: 'git 凭据可非交互使用',
          precheckPip: 'python3 -m pip 可用',
          precheckDirty: '被修改的已跟踪文件',
          precheckAhead: '本地领先 origin/main 的提交',
          precheckDiskLock: '磁盘空间 / 其他更新任务',
          rootCmdsHint:
            '若 systemd 单元或 sudoers 缺失，预检失败并给出上面可一键复制的命令（需 root；运行副本不必手工复制）。',
          copyCmds: '复制',
          copied: '已复制',
          errE6108:
            '仓库中尚无 tools/online_updater/online_updater.py。请先用现有方式把包含本页面和 updater 的后端代码部署到服务器并重启 oms，再使用本页面。不要在页面里凭空生成脚本。',
          run: '执行更新…',
          running: '更新中…',
          progressTitle: '更新进度',
          okTitle: '更新成功',
          okBody: '进程存活、端口监听、/docs 连续 3 次通过，磁盘 HEAD 与预期一致。',
          okBoot: '已从当前仓库引导部署运行副本。',
          syncOk: 'updater 已从 {from} 同步到 {to}，下次 oms-updater 启动生效。',
          syncSkip: 'updater 本已一致，跳过同步。',
          syncFail: 'updater 同步失败（E6105），但后端更新本身已成功；已部署文件保持上一版。',
          rbTitle: '更新失败，已自动回滚',
          rbBeforeRestart: '失败发生在 ⑤ 之前，旧进程一直在运行，没有重启。依赖可能处于半更新状态。',
          rbAfterRestart: '已回到更新前的 commit 并重启，旧版本探测通过。',
          noSync: '未同步 updater，已部署版本保持为上一版 {version}。',
          failTitle: '更新失败，未开启自动回滚',
          failBody: '工作区已被 reset / pull 改动，请联系管理员按应急流程处理。',
          rbFailTitle: '回滚也失败，需要人工介入',
          rbFailBody: '请联系管理员，SSH 到服务器以 hbs 用户按应急流程处理。',
          stalledTitle: 'updater 心跳丢失',
          stalledBody: '请联系管理员处理。'
        },
        confirm: {
          title: '二次确认',
          password: '当前登录密码',
          cancel: '取消',
          frontBody:
            '将把上传的新版本解压到 /app/hbs/oms/dist_releases 后，原子切换 /app/hbs/oms/dist 软链接；旧目标 /home/dev/oms/dist 不动、不会向其写入，不会重启任何服务，也不会触及 Soybean-backend。请输入当前登录密码，由后端校验。',
          frontOk: '确认并发布',
          backBody:
            '将按序执行上面五条命令，服务会重启，页面会短暂断开并自动恢复；当前 commit 为 {headSha}。请输入当前登录密码，由后端校验。',
          backOk: '确认并执行',
          rollbackFrontBody:
            '将把 /app/hbs/oms/dist 软链接切换到 {path}。不会重启服务，不会向 /home/dev/oms/dist 写入。若目标是原始链接目录，仅切回、不写入（属 root）。请输入当前登录密码，由后端校验。',
          rollbackOk: '确认回滚',
          rollbackBackBody:
            '将把后端回滚到更新前的 commit {oldSha}：git reset --hard 该 commit，按旧 requirements 重装依赖，并重启 oms，页面会短暂断开。请输入当前登录密码，由后端校验。'
        },
        history: {
          title: '版本历史与回滚',
          tabFront: '前端',
          tabBack: '后端',
          colVersion: '版本',
          colLocation: '位置/说明',
          colTime: '时间',
          colOperator: '操作人',
          colResult: '结果',
          colCurrent: '当前',
          colCommit: 'commit',
          colSubject: '说明',
          currentMark: '● 当前',
          viewLog: '查看日志',
          rollbackFrontRow: '回滚到此版本',
          rollbackFrontPrev: '回滚前端到上一个版本',
          rollbackBack: '回滚到更新前',
          hint: '前端回滚列表来自 dist_releases 中的版本以及作为初始备份的 /home/dev/oms/dist（标注「原始链接目标，属 root，只切回、不写入」），把软链接切回去即可，不需要重启；后端回滚是 git reset --hard 旧 commit → 重装依赖 → 重启 → 探测，只允许选择任务记录里存在的 commit。',
          originalTarget: '原始链接目标，属 root，只切回、不写入'
        },
        audit: {
          title: '操作审计',
          colTime: '时间',
          colAction: '操作',
          colTarget: '对象',
          colResult: '结果',
          colOperator: '操作人',
          colIp: 'IP',
          actionFrontendPublish: '前端发布',
          actionFrontendRollback: '前端回滚',
          actionBackendRun: '后端更新',
          actionBackendRollback: '后端回滚',
          actionBootstrap: '首次引导部署 updater',
          actionSync: '同步 updater',
          hint: '审计记录操作人、IP、动作（含首次引导部署 updater、同步 updater）、参数摘要（只含布尔选项、sha256 与 updater 版本）和结果；密码与令牌永不入库、不入日志。'
        },
        risk: {
          title: '目录关系与风险',
          colScene: '场景',
          colAsIs: '现状',
          colHow: '发布方式'
        },
        phase: {
          idle: 'IDLE',
          queued: 'QUEUED',
          running: 'RUNNING',
          restarting: 'RESTARTING',
          probing: 'PROBING',
          success: 'SUCCESS',
          rollingBack: 'ROLLING_BACK',
          rolledBack: 'ROLLED_BACK',
          rollbackFailed: 'ROLLBACK_FAILED',
          failed: 'FAILED',
          stalled: 'STALLED'
        },
        step: {
          wait: '等待',
          process: '执行中',
          finish: '完成',
          error: '失败',
          skip: '未执行'
        },
        tag: {
          fixed: '固定',
          suggested: '建议',
          rollback: '回滚'
        },
        poll: {
          restarting: '服务重启中，正在等待恢复…',
          timeout: '等待服务恢复超时，请稍后刷新；若仍失败请联系管理员'
        },
        log: {
          copy: '复制',
          download: '下载',
          filter: '日志关键字过滤',
          truncated: '仅显示最近 5000 行'
        },
        empty: {
          noAuth: '无权限查看系统在线升级',
          noHistory: '暂无版本记录',
          noAudit: '暂无审计记录',
          noRollback: '没有可回滚的上一版本',
          loadFail: '加载失败',
          retry: '重试'
        },
        error: {
          E6001: '无权限',
          E6002: '二次确认失败，请检查当前登录密码',
          E6003: '参数非法',
          E6101: '已有更新任务正在运行，请等待结束后再试',
          E6102: 'updater 未运行或触发失败',
          E6103: '已部署 updater 版本低于最低要求，已禁用执行更新',
          E6104: '新版 updater 需要尚未落地的 systemd 或 sudoers 变更，请先按提示完成后再更新',
          E6105: 'updater 同步失败，但后端更新本身已成功；已部署文件保持上一版',
          E6106: '未配置 oms-updater.service，请用 root 执行创建单元与 daemon-reload 命令',
          E6107: 'sudoers 未放行 /bin/systemctl start --no-block oms-updater，请用 root 按提示追加并校验',
          E6108:
            '仓库中尚无 tools/online_updater/online_updater.py。请先用现有方式部署包含本页面和 updater 的后端代码并重启 oms，再使用本页面',
          E6109: '首次引导部署 updater 失败（权限、语法、标准库或写入），未触发更新',
          E6201:
            '启动/布局校验失败：dist 不是软链接，或后端目录不在并列位置，或 /app/hbs/oms 不可写。写操作已禁用；oms 本身仍可运行',
          E6202: 'zip 校验失败（魔数、大小或 sha256 不一致）',
          E6203: 'zip 含非法条目（路径穿越、符号链接、超限或保留名）',
          E6204: '缺少 index.html 或资源引用不完整',
          E6205: '磁盘空间不足（需 ≥ 解压后大小 ×2 + 1 GB）',
          E6206: '发布后验证失败，已自动切回旧版本',
          E6301: '命令步骤失败',
          E6302: '步骤超时',
          E6303: '重启后探测失败',
          E6401: '更新失败，已自动回滚',
          E6402: '回滚失败，需要人工介入'
        }
      },
      common: {
        status: {
          enable: '启用',
          disable: '禁用'
        }
      },
      role: {
        title: '角色列表',
        roleName: '角色名称',
        roleCode: '角色编码',
        roleStatus: '角色状态',
        roleDesc: '角色描述',
        menuAuth: '菜单权限',
        buttonAuth: '按钮权限',
        superRoleReadonlyTip: 'R_SUPER 为内置超级角色，始终拥有全部权限，仅供查看',
        form: {
          roleName: '请输入角色名称',
          roleCode: '请输入角色编码',
          roleStatus: '请选择角色状态',
          roleDesc: '请输入角色描述'
        },
        addRole: '新增角色',
        editRole: '编辑角色'
      },
      user: {
        title: '用户列表',
        userName: '用户名',
        userGender: '性别',
        nickName: '昵称',
        userPhone: '手机号',
        userEmail: '邮箱',
        userStatus: '用户状态',
        userRole: '用户角色',
        userPassword: '初始密码',
        form: {
          userName: '请输入用户名',
          userGender: '请选择性别',
          nickName: '请输入昵称',
          userPhone: '请输入手机号',
          userEmail: '请输入邮箱',
          userStatus: '请选择用户状态',
          userRole: '请选择用户角色',
          userPassword: '请输入初始密码'
        },
        addUser: '新增用户',
        editUser: '编辑用户',
        gender: {
          male: '男',
          female: '女'
        }
      },
      menu: {
        home: '首页',
        title: '菜单列表',
        id: 'ID',
        parentId: '父级菜单ID',
        menuType: '菜单类型',
        menuName: '菜单名称',
        routeName: '路由名称',
        routePath: '路由路径',
        pathParam: '路径参数',
        layout: '布局',
        page: '页面组件',
        i18nKey: '国际化key',
        icon: '图标',
        localIcon: '本地图标',
        iconTypeTitle: '图标类型',
        order: '排序',
        constant: '常量路由',
        keepAlive: '缓存路由',
        href: '外链',
        hideInMenu: '隐藏菜单',
        activeMenu: '高亮的菜单',
        multiTab: '支持多页签',
        fixedIndexInTab: '固定在页签中的序号',
        query: '路由参数',
        button: '按钮',
        buttonCode: '按钮编码',
        buttonDesc: '按钮描述',
        menuStatus: '菜单状态',
        form: {
          home: '请选择首页',
          menuType: '请选择菜单类型',
          menuName: '请输入菜单名称',
          routeName: '请输入路由名称',
          routePath: '请输入路由路径',
          pathParam: '请输入路径参数',
          page: '请选择页面组件',
          layout: '请选择布局组件',
          i18nKey: '请输入国际化key',
          icon: '请输入图标',
          localIcon: '请选择本地图标',
          order: '请输入排序',
          keepAlive: '请选择是否缓存路由',
          href: '请输入外链',
          hideInMenu: '请选择是否隐藏菜单',
          activeMenu: '请选择高亮的菜单的路由名称',
          multiTab: '请选择是否支持多标签',
          fixedInTab: '请选择是否固定在页签中',
          fixedIndexInTab: '请输入固定在页签中的序号',
          queryKey: '请输入路由参数Key',
          queryValue: '请输入路由参数Value',
          button: '请选择是否按钮',
          buttonCode: '请输入按钮编码',
          buttonDesc: '请输入按钮描述',
          menuStatus: '请选择菜单状态'
        },
        addMenu: '新增菜单',
        editMenu: '编辑菜单',
        addChildMenu: '新增子菜单',
        type: {
          directory: '目录',
          menu: '菜单'
        },
        iconType: {
          iconify: 'iconify图标',
          local: '本地图标'
        }
      }
    }
  },
  form: {
    required: '不能为空',
    userName: {
      required: '请输入用户名',
      invalid: '用户名格式不正确'
    },
    phone: {
      required: '请输入手机号',
      invalid: '手机号格式不正确'
    },
    pwd: {
      required: '请输入密码',
      invalid: '密码格式不正确，6-18位字符，包含字母、数字、下划线'
    },
    confirmPwd: {
      required: '请输入确认密码',
      invalid: '两次输入密码不一致'
    },
    code: {
      required: '请输入验证码',
      invalid: '验证码格式不正确'
    },
    email: {
      required: '请输入邮箱',
      invalid: '邮箱格式不正确'
    }
  },
  dropdown: {
    closeCurrent: '关闭',
    closeOther: '关闭其它',
    closeLeft: '关闭左侧',
    closeRight: '关闭右侧',
    closeAll: '关闭所有',
    pin: '固定标签',
    unpin: '取消固定'
  },
  icon: {
    themeConfig: '主题配置',
    themeSchema: '主题模式',
    lang: '切换语言',
    fullscreen: '全屏',
    fullscreenExit: '退出全屏',
    reload: '刷新页面',
    collapse: '折叠菜单',
    expand: '展开菜单',
    pin: '固定',
    unpin: '取消固定'
  },
  datatable: {
    itemCount: '共 {total} 条',
    fixed: {
      left: '左固定',
      right: '右固定',
      unFixed: '取消固定'
    }
  }
};

export default local;
