const local: App.I18n.Schema = {
  system: {
    title: 'HSG Project Management System',
    updateTitle: 'System Version Update Notification',
    updateContent: 'A new version of the system has been detected. Do you want to refresh the page immediately?',
    updateConfirm: 'Refresh immediately',
    updateCancel: 'Later'
  },
  common: {
    action: 'Action',
    add: 'Add',
    addSuccess: 'Add Success',
    backToHome: 'Back to home',
    batchDelete: 'Batch Delete',
    cancel: 'Cancel',
    close: 'Close',
    check: 'Check',
    selectAll: 'Select All',
    expandColumn: 'Expand Column',
    columnSetting: 'Column Setting',
    config: 'Config',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    deleteSuccess: 'Delete Success',
    confirmDelete: 'Are you sure you want to delete?',
    edit: 'Edit',
    warning: 'Warning',
    error: 'Error',
    index: 'Index',
    keywordSearch: 'Please enter keyword',
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    lookForward: 'Coming soon',
    modify: 'Modify',
    modifySuccess: 'Modify Success',
    noData: 'No Data',
    operate: 'Operate',
    pleaseCheckValue: 'Please check whether the value is valid',
    refresh: 'Refresh',
    reset: 'Reset',
    search: 'Search',
    switch: 'Switch',
    tip: 'Tip',
    trigger: 'Trigger',
    update: 'Update',
    updateSuccess: 'Update Success',
    userCenter: 'User Center',
    yesOrNo: {
      yes: 'Yes',
      no: 'No'
    }
  },
  request: {
    logout: 'Logout user after request failed',
    logoutMsg: 'User status is invalid, please log in again',
    logoutWithModal: 'Pop up modal after request failed and then log out user',
    logoutWithModalMsg: 'User status is invalid, please log in again',
    refreshToken: 'The requested token has expired, refresh the token',
    tokenExpired: 'The requested token has expired'
  },
  theme: {
    themeDrawerTitle: 'Theme Configuration',
    tabs: {
      appearance: 'Appearance',
      layout: 'Layout',
      general: 'General',
      preset: 'Preset'
    },
    appearance: {
      themeSchema: {
        title: 'Theme Schema',
        light: 'Light',
        dark: 'Dark',
        auto: 'Follow System'
      },
      grayscale: 'Grayscale',
      colourWeakness: 'Colour Weakness',
      themeColor: {
        title: 'Theme Color',
        primary: 'Primary',
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        error: 'Error',
        followPrimary: 'Follow Primary'
      },
      themeRadius: {
        title: 'Theme Radius'
      },
      recommendColor: 'Apply Recommended Color Algorithm',
      recommendColorDesc: 'The recommended color algorithm refers to',
      preset: {
        title: 'Theme Presets',
        apply: 'Apply',
        applySuccess: 'Preset applied successfully',
        default: {
          name: 'Default Preset',
          desc: 'Default theme preset with balanced settings'
        },
        dark: {
          name: 'Dark Preset',
          desc: 'Dark theme preset for night time usage'
        },
        compact: {
          name: 'Compact Preset',
          desc: 'Compact layout preset for small screens'
        },
        azir: {
          name: "Azir's Preset",
          desc: 'It is a cold and elegant preset that Azir likes'
        }
      }
    },
    layout: {
      layoutMode: {
        title: 'Layout Mode',
        vertical: 'Vertical Mode',
        horizontal: 'Horizontal Mode',
        'vertical-mix': 'Vertical Mix Mode',
        'vertical-hybrid-header-first': 'Left Hybrid Header-First',
        'top-hybrid-sidebar-first': 'Top-Hybrid Sidebar-First',
        'top-hybrid-header-first': 'Top-Hybrid Header-First',
        vertical_detail: 'Vertical menu layout, with the menu on the left and content on the right.',
        'vertical-mix_detail':
          'Vertical mix-menu layout, with the primary menu on the dark left side and the secondary menu on the lighter left side.',
        'vertical-hybrid-header-first_detail':
          'Left hybrid layout, with the primary menu at the top, the secondary menu on the dark left side, and the tertiary menu on the lighter left side.',
        horizontal_detail: 'Horizontal menu layout, with the menu at the top and content below.',
        'top-hybrid-sidebar-first_detail':
          'Top hybrid layout, with the primary menu on the left and the secondary menu at the top.',
        'top-hybrid-header-first_detail':
          'Top hybrid layout, with the primary menu at the top and the secondary menu on the left.'
      },
      tab: {
        title: 'Tab Settings',
        visible: 'Tab Visible',
        cache: 'Tag Bar Info Cache',
        cacheTip: 'Keep the tab bar information after leaving the page',
        height: 'Tab Height',
        mode: {
          title: 'Tab Mode',
          slider: 'Slider',
          chrome: 'Chrome',
          button: 'Button'
        },
        closeByMiddleClick: 'Close Tab by Middle Click',
        closeByMiddleClickTip: 'Enable closing tabs by clicking with the middle mouse button'
      },
      header: {
        title: 'Header Settings',
        height: 'Header Height',
        breadcrumb: {
          visible: 'Breadcrumb Visible',
          showIcon: 'Breadcrumb Icon Visible'
        }
      },
      sider: {
        title: 'Sider Settings',
        inverted: 'Dark Sider',
        width: 'Sider Width',
        collapsedWidth: 'Sider Collapsed Width',
        mixWidth: 'Mix Sider Width',
        mixCollapsedWidth: 'Mix Sider Collapse Width',
        mixChildMenuWidth: 'Mix Child Menu Width',
        autoSelectFirstMenu: 'Auto Select First Submenu',
        autoSelectFirstMenuTip:
          'When a first-level menu is clicked, the first submenu is automatically selected and navigated to the deepest level'
      },
      footer: {
        title: 'Footer Settings',
        visible: 'Footer Visible',
        fixed: 'Fixed Footer',
        height: 'Footer Height',
        right: 'Right Footer'
      },
      content: {
        title: 'Content Area Settings',
        scrollMode: {
          title: 'Scroll Mode',
          tip: 'The theme scroll only scrolls the main part, the outer scroll can carry the header and footer together',
          wrapper: 'Wrapper',
          content: 'Content'
        },
        page: {
          animate: 'Page Animate',
          mode: {
            title: 'Page Animate Mode',
            fade: 'Fade',
            'fade-slide': 'Slide',
            'fade-bottom': 'Fade Zoom',
            'fade-scale': 'Fade Scale',
            'zoom-fade': 'Zoom Fade',
            'zoom-out': 'Zoom Out',
            none: 'None'
          }
        },
        fixedHeaderAndTab: 'Fixed Header And Tab'
      }
    },
    general: {
      title: 'General Settings',
      watermark: {
        title: 'Watermark Settings',
        visible: 'Watermark Full Screen Visible',
        text: 'Custom Watermark Text',
        enableUserName: 'Enable User Name Watermark',
        enableTime: 'Show Current Time',
        timeFormat: 'Time Format'
      },
      multilingual: {
        title: 'Multilingual Settings',
        visible: 'Display multilingual button'
      },
      globalSearch: {
        title: 'Global Search Settings',
        visible: 'Display GlobalSearch button'
      }
    },
    configOperation: {
      copyConfig: 'Copy Config',
      copySuccessMsg: 'Copy Success, Please replace the variable "themeSettings" in "src/theme/settings.ts"',
      resetConfig: 'Reset Config',
      resetSuccessMsg: 'Reset Success'
    }
  },
  route: {
    login: 'Login',
    403: 'No Permission',
    404: 'Page Not Found',
    500: 'Server Error',
    'iframe-page': 'Iframe',
    home: 'Home',
    'comm-param': 'Common Parameters',
    'comm-param_common-code': 'Common Codes',
    'comm-param_country-holiday': 'Country Public Holidays',
    'project-manage': 'Project Management',
    'project-manage_bug-manage': 'Bug Management',
    'project-manage_task-monitor': 'Member Task Monitoring',
    'project-manage_project-plan': 'Project Plan',
    'project-manage_project-member': 'Project Members',
    'project-manage_project-list': 'Project List',
    'project-manage_project-duty': 'Project Duty',
    'project-manage_project-holiday': 'Project Holidays',
    'project-manage_release-manage': 'Release Management',
    'project-manage_release-manage_release-apply': 'Release Requests',
    'project-manage_release-manage_release-manual': 'Release Manuals',
    'project-manage_release-manage_release-workflow': 'Approval Workflow',
    'project-manage_bug-manage_failed-bug': 'Failed Bug Management',
    'project-manage_bug-manage_bug-review': 'Unanalyzed Failed Bugs',
    'project-manage_bug-manage_bug-assign': 'Bug Batch Assignment',
    'project-manage_bug-manage_bug-dashboard': 'Bug Dashboard',
    'schedule-manage': 'Scheduled Tasks',
    'schedule-manage_scheduler-job': 'Scheduler Job List',
    'schedule-manage_script-manage': 'Script Management',
    dept: 'Department Management',
    dept_skill: 'Skill Profile',
    dept_skill_dashboard: 'Skill Dashboard',
    dept_skill_maintain: 'Employee Skills',
    dept_skill_library: 'Skill Library',
    dept_skill_compare: 'Team Comparison',
    dept_skill_department: 'Departments',
    dept_skill_setting: 'Skill Settings',
    'dept_project-dist': 'Staff Project Distribution',
    dept_project: 'Department Projects',
    document: 'Document',
    document_project: 'Project Document',
    'document_project-link': 'Project Document(External Link)',
    document_video: 'Video Tutorial',
    document_vue: 'Vue Document',
    document_vite: 'Vite Document',
    document_unocss: 'UnoCSS Document',
    document_naive: 'Naive UI Document',
    'document_pro-naive': 'Pro Naive UI Document',
    document_antd: 'Ant Design Vue Document',
    document_alova: 'Alova Document',
    'user-center': 'User Center',
    about: 'About',
    function: 'System Function',
    alova: 'Alova Example',
    alova_request: 'Alova Request',
    alova_scenes: 'Scenario Request',
    'pro-naive': 'Pro Naive Example',
    'pro-naive_form': 'Form',
    'pro-naive_form_basic': 'Basic Form',
    'pro-naive_form_query': 'Query Form',
    'pro-naive_form_step': 'Step Form',
    'pro-naive_table': 'Table',
    'pro-naive_table_remote': 'Remote',
    'pro-naive_table_row-edit': 'Row Edit',
    function_tab: 'Tab',
    'function_multi-tab': 'Multi Tab',
    'function_hide-child': 'Hide Child',
    'function_hide-child_one': 'Hide Child',
    'function_hide-child_two': 'Two',
    'function_hide-child_three': 'Three',
    function_request: 'Request',
    'function_toggle-auth': 'Toggle Auth',
    'function_super-page': 'Super Admin Visible',
    manage: 'System Manage',
    manage_user: 'User Manage',
    'manage_user-detail': 'User Detail',
    manage_role: 'Role Manage',
    manage_menu: 'Menu Manage',
    'manage_online-update': 'System Online Update',
    'multi-menu': 'Multi Menu',
    'multi-menu_first': 'Menu One',
    'multi-menu_first_child': 'Menu One Child',
    'multi-menu_second': 'Menu Two',
    'multi-menu_second_child': 'Menu Two Child',
    'multi-menu_second_child_home': 'Menu Two Child Home',
    exception: 'Exception',
    exception_403: '403',
    exception_404: '404',
    exception_500: '500',
    plugin: 'Plugin',
    plugin_copy: 'Copy',
    plugin_charts: 'Charts',
    plugin_charts_echarts: 'ECharts',
    plugin_charts_antv: 'AntV',
    plugin_charts_vchart: 'VChart',
    plugin_editor: 'Editor',
    plugin_editor_quill: 'Quill',
    plugin_editor_markdown: 'Markdown',
    plugin_icon: 'Icon',
    plugin_map: 'Map',
    plugin_print: 'Print',
    plugin_swiper: 'Swiper',
    plugin_video: 'Video',
    plugin_barcode: 'Barcode',
    plugin_pinyin: 'pinyin',
    plugin_excel: 'Excel',
    plugin_pdf: 'PDF preview',
    plugin_gantt: 'Gantt Chart',
    plugin_gantt_dhtmlx: 'dhtmlxGantt',
    plugin_gantt_vtable: 'VTableGantt',
    plugin_typeit: 'Typeit',
    plugin_tables: 'Tables',
    plugin_tables_vtable: 'VTable'
  },
  page: {
    deptSkill: {
      common: {
        dept: 'Department',
        deptPlaceholder: 'Please select department',
        avatar: 'Avatar',
        position: 'Position',
        positionPlaceholder: 'Please select position',
        keywordPlaceholder: 'Name / No. / Position',
        status: 'Status',
        statusEnable: 'Enabled',
        statusDisable: 'Disabled',
        empNo: 'Employee No.',
        empName: 'Name',
        hireDate: 'Hire Date',
        email: 'Email',
        phone: 'Phone',
        remark: 'Remark',
        updateTime: 'Updated At',
        category: 'Category',
        categoryPlaceholder: 'Please select category',
        skillName: 'Skill Name',
        skillNamePlaceholder: 'Please enter skill name',
        description: 'Description',
        sort: 'Sort',
        level: 'Level',
        certified: 'Certified',
        certName: 'Certificate Name',
        employeeCount: 'Employees',
        deptCount: 'Direct Employees',
        skillCount: 'Skill Count',
        avgLevel: 'Avg. Level'
      },
      dashboard: {
        headcount: 'Headcount',
        coverageRate: 'Coverage Rate',
        toImproveCount: 'Skills to Improve',
        heatmap: 'Skill Proficiency Heatmap (Levels 1–5)',
        heatmapTip: "Click a name row to open the employee's skill maintenance",
        heatmapEmployeeCol: 'Employee',
        level1: 'Beginner',
        level2: 'Basic',
        level3: 'Proficient',
        level4: 'Skilled',
        level5: 'Expert',
        heatmapTipLevel: '{name} · {skill}: Level {level} ({levelName})',
        heatmapTipNone: '{name} · {skill}: Not evaluated',
        heatmapEmpty: 'No employees under the current filters',
        radar: 'Average vs Target',
        topSkills: 'Top 10 Skills (by mastered count)',
        distribution: 'Category Distribution',
        gaps: 'Skill Gap Alerts',
        expertInfo: '{expertCount} experts / {minExperts} required',
        needTraining: 'Urgent',
        suggestTraining: 'Priority',
        export: 'Export CSV',
        exportSuccess: 'Export success',
        unevaluated: 'Unevaluated',
        masteredPeople: '{count} mastered'
      },
      maintain: {
        employeeList: 'Employees',
        addEmployee: 'Add Employee',
        editEmployee: 'Edit Employee',
        deleteEmployeeTip: 'Deleting the employee will also delete all skill assessments. Continue?',
        avatar: {
          upload: 'Upload Avatar',
          change: 'Change Avatar',
          remove: 'Remove Avatar, Restore Default',
          removeConfirm: 'Remove this avatar?',
          pending: 'Pending',
          defaultHint: 'Currently showing the default initial avatar',
          formatHint: 'JPG / PNG / WEBP only, ≤ 2MB, shortest side ≥ 128px; cropped to 256×256.',
          viewLarge: 'View Large',
          errType: 'Unsupported format "{type}", only JPG / PNG / WEBP',
          errOversize: 'File is {size}MB, over the 2MB limit',
          errTooSmall: 'Image too small ({width}×{height}), shortest side must be ≥ 128px',
          errUnreadable: 'Cannot read this image, please try another',
          savedAvatarUpdated: 'Saved: avatar updated',
          savedAvatarRemoved: 'Saved: avatar removed, showing the default initial avatar',
          savedProfile: 'Saved',
          avatarFailed: 'Profile saved, but avatar upload failed: {msg}',
          cropTitle: 'Crop Avatar',
          shape: 'Shape',
          shapeCircle: 'Circle',
          shapeSquare: 'Square',
          reset: 'Reset',
          cropLoading: 'Loading image…'
        },
        infoCard: 'Employee Info',
        deptPath: 'Department Path',
        skillTable: 'Skill List',
        addSkill: 'Add Skill',
        addSkillTitle: 'Add Skill',
        addSkillPlaceholder: 'Select skill by category',
        addSkillEmpty: 'All skills have been added. Create more in Skill Library first.',
        remove: 'Remove',
        unsaved: 'Unsaved changes',
        saveTip: 'Saved: {inserted} added / {updated} updated / {deleted} deleted',
        leaveConfirm: 'You have unsaved changes that will be lost. Leave anyway?',
        radar: 'Category Radar',
        radarSelf: 'Self',
        radarDept: 'Dept Avg',
        radarTarget: 'Target',
        selectTip: 'Select an employee on the left to view the skill profile'
      },
      library: {
        categories: 'Categories',
        skills: 'Skills',
        addCategory: 'Add Category',
        editCategory: 'Edit Category',
        categoryName: 'Category Name',
        addSkill: 'Add Skill',
        editSkill: 'Edit Skill',
        deleteCategoryTip: 'Delete this category?',
        deleteSkillTip: 'This will also delete {n} employee assessments. Continue?'
      },
      compare: {
        filterTitle: 'Filters',
        summary: 'Department Summary',
        targetLevel: 'Target Level',
        headcount: 'Headcount',
        noData: 'No data'
      },
      department: {
        deptName: 'Department Name',
        deptNamePlaceholder: 'Please enter department name',
        parentDept: 'Parent Department',
        parentTop: 'Top Level',
        employeeCount: 'Direct Employees',
        addTop: 'Add Top Department',
        addChild: 'Add Sub Department',
        deleteTip: 'Delete this department?',
        searchPlaceholder: 'Search department name'
      },
      setting: {
        card: 'Metric Settings',
        targetLevel: 'Target Level',
        expertLevel: 'Expert Level',
        gapAlertMinExperts: 'Gap Alert Experts',
        masteredLevel: 'Mastered Level',
        updateBy: 'Last Modified By',
        updateTime: 'Last Modified At'
      }
    },
    deptProjectDist: {
      title: 'Staff Project Distribution',
      readonlyTip: 'Read-only: the menu grants view and filter access only; editing is not allowed.',
      statTotal: '{n} on duty',
      statOver: '{n} over 100%',
      statUnder: '{n} under 100%',
      statUnassigned: '{n} unassigned',
      statUntouched: '{n} of them unchanged this time and not blocking save',
      selectedCells: '{n} cells selected',
      team: 'Team',
      teamPlaceholder: 'Select team',
      member: 'Member',
      memberPlaceholder: 'Name or staff no.',
      project: 'Project',
      projectPlaceholder: 'Filter by project',
      onlyIssue: 'Only show people whose total is not 100%',
      hideEmptyProjects: 'Hide project columns without allocation',
      edit: 'Edit',
      exitEdit: 'Exit Edit',
      fillValuePlaceholder: 'Value',
      fillSelection: 'Fill Selection',
      clearSelection: 'Clear Selection',
      fillDown: 'Fill Down',
      noRowAbove: 'The first row has no row above to copy from',
      copyAbove: 'Copy Row Above',
      undo: 'Undo',
      redo: 'Redo',
      discardChanges: 'Discard Changes',
      discardConfirm: 'Discard all changes this time?',
      save: 'Save',
      saved: 'Saved',
      exportExcel: 'Export Excel',
      exportSavedTip: 'There are unsaved changes. The export contains saved data only. Continue?',
      changeLog: 'Change Log',
      changeLogNote:
        'Each save is a batch; every changed cell gets one row: who, when, which person and project, before and after values.',
      filterByMember: 'Filter by member',
      colTime: 'Time',
      colActor: 'Actor',
      colBatch: 'Batch',
      colOld: 'Before',
      colNew: 'After',
      colSource: 'Source',
      sourceEdit: 'Edit',
      sourceInit: 'Init',
      sourceEmpDelete: 'Employee deleted',
      unsavedCells: '{n} cells unsaved, involving {m} members',
      savedNow: 'Saved',
      sheetName: 'Department Staff Project Distribution',
      totalRow: 'Total (filtered {n} members)',
      participants: '{n} people',
      legend:
        'Legend: green cell = allocated; red row = total > 100%; yellow row = total < 100%; blue dot = unsaved change; dot after name = changed this time',
      continueEdit: 'Continue editing',
      saveBlockedTitle: 'Save blocked',
      saveBlockedBody: '{n} of the changed members have totals not equal to 100%',
      blockNote: 'Click a name to locate the row. Unchanged members are not validated this time.',
      exitEditTitle: 'Exit Edit',
      leaveConfirmTitle: 'Unsaved changes',
      leaveConfirm: 'There are unsaved changes. Save before leaving?',
      saveAndLeave: 'Save & Leave',
      discardAndLeave: 'Discard & Leave',
      invalidInput: 'Invalid input: a cell only accepts 0-100%. Try 50, 50% or 0.5; delete content to clear',
      emptyNoMember: 'No member matches the current filters. Please relax the filters.',
      emptyNoProject: 'Please create projects in "Department Projects" first',
      goProject: 'Go to Department Projects',
      changedTip: 'Changed this time',
      projectDist: 'Project Allocation',
      totalWorkload: 'Total Workload',
      projectCount: 'Active Projects',
      over100: 'Over 100%',
      under100: 'Under 100%',
      unassigned: 'Unassigned',
      total: 'Total',
      category: 'Category',
      err: {
        E7401: 'A cell only accepts numbers between 0-100%',
        E7402: 'Save blocked: {n} of the changed members have totals not equal to 100%',
        E7403: 'Employees or projects have changed (a member or a project was disabled). Please refresh and retry',
        E7411: 'Project name already exists and must be unique',
        E7412: 'This project still has allocations and cannot be deleted',
        E7413: 'This project still has allocations and cannot be disabled',
        E7414: '"Unassigned" is the default category project and cannot be disabled or deleted'
      }
    },
    deptProject: {
      title: 'Department Projects',
      intro:
        'Department Projects maintain the project columns of the distribution grid. Only projects without any allocation can be disabled; disabled projects no longer appear as grid columns. Projects with allocations cannot be deleted.',
      readonly: 'Read-only: view only',
      searchPlaceholder: 'Project name',
      colSort: 'Sort',
      colName: 'Project Name',
      colType: 'Type',
      typeNormal: 'Project',
      typeCategory: 'Category',
      colStatus: 'Status',
      statusEnable: 'Enabled',
      statusDisable: 'Disabled',
      allocCount: 'Allocated',
      colRemark: 'Remark',
      moveUp: 'Move Up',
      moveDown: 'Move Down',
      add: 'Add Project',
      disable: 'Disable',
      enable: 'Enable',
      unassignedTip: '"Unassigned" is the default category project and cannot be disabled or deleted',
      disableBlocked:
        '"{project}" still has allocations and cannot be disabled: {members}. Move these people to other projects in Staff Project Distribution first',
      deleteBlocked: '"{project}" still has allocations and cannot be deleted: {members}',
      deleteConfirm: 'Delete "{project}"?',
      sortSaved: 'Order updated',
      unassignedTypeFixed: '"Unassigned" type cannot be changed',
      form: {
        name: 'Project Name',
        namePlaceholder: 'Enter project name',
        nameSelectPlaceholder: 'Select a project from the project list',
        alreadyAdded: 'Added',
        type: 'Type',
        remark: 'Remark',
        remarkPlaceholder: 'Enter remark (optional)'
      },
      nameDuplicated: 'Project name already exists and must be unique'
    },
    login: {
      common: {
        loginOrRegister: 'Login / Register',
        userNamePlaceholder: 'Please enter user name',
        phonePlaceholder: 'Please enter phone number',
        codePlaceholder: 'Please enter verification code',
        passwordPlaceholder: 'Please enter password',
        confirmPasswordPlaceholder: 'Please enter password again',
        codeLogin: 'Verification code login',
        confirm: 'Confirm',
        back: 'Back',
        validateSuccess: 'Verification passed',
        loginSuccess: 'Login successfully',
        welcomeBack: 'Welcome back, {userName} !'
      },
      pwdLogin: {
        title: 'Password Login',
        rememberMe: 'Remember me',
        forgetPassword: 'Forget password?',
        register: 'Register',
        otherAccountLogin: 'Other Account Login',
        otherLoginMode: 'Other Login Mode',
        superAdmin: 'Super Admin',
        admin: 'Admin',
        user: 'User'
      },
      codeLogin: {
        title: 'Verification Code Login',
        getCode: 'Get verification code',
        reGetCode: 'Reacquire after {time}s',
        sendCodeSuccess: 'Verification code sent successfully',
        imageCodePlaceholder: 'Please enter image verification code'
      },
      register: {
        title: 'Register',
        agreement: 'I have read and agree to',
        protocol: '《User Agreement》',
        policy: '《Privacy Policy》'
      },
      resetPwd: {
        title: 'Reset Password'
      },
      bindWeChat: {
        title: 'Bind WeChat'
      }
    },
    about: {
      title: 'About',
      introduction: `SoybeanAdmin is an elegant and powerful admin template, based on the latest front-end technology stack, including Vue3, Vite7, TypeScript, Pinia and UnoCSS. It has built-in rich theme configuration and components, strict code specifications, and an automated file routing system. In addition, it also uses the online mock data solution based on ApiFox. SoybeanAdmin provides you with a one-stop admin solution, no additional configuration, and out of the box. It is also a best practice for learning cutting-edge technologies quickly.`,
      projectInfo: {
        title: 'Project Info',
        version: 'Version',
        latestBuildTime: 'Latest Build Time',
        githubLink: 'Github Link',
        previewLink: 'Preview Link'
      },
      prdDep: 'Production Dependency',
      devDep: 'Development Dependency'
    },
    home: {
      branchDesc:
        'For the convenience of everyone in developing and updating the merge, we have streamlined the code of the main branch, only retaining the homepage menu, and the rest of the content has been moved to the example branch for maintenance. The preview address displays the content of the example branch.',
      greeting: 'Good morning, {userName}, today is another day full of vitality!',
      weatherDesc: 'Today is cloudy to clear, 20℃ - 25℃!',
      projectCount: 'Project Count',
      todo: 'Todo',
      message: 'Message',
      downloadCount: 'Download Count',
      registerCount: 'Register Count',
      schedule: 'Work and rest Schedule',
      study: 'Study',
      work: 'Work',
      rest: 'Rest',
      entertainment: 'Entertainment',
      visitCount: 'Visit Count',
      turnover: 'Turnover',
      dealCount: 'Deal Count',
      projectNews: {
        title: 'Project News',
        moreNews: 'More News',
        desc1: 'Soybean created the open source project soybean-admin on May 28, 2021!',
        desc2: 'Yanbowe submitted a bug to soybean-admin, the multi-tab bar will not adapt.',
        desc3: 'Soybean is ready to do sufficient preparation for the release of soybean-admin!',
        desc4: 'Soybean is busy writing project documentation for soybean-admin!',
        desc5: 'Soybean just wrote some of the workbench pages casually, and it was enough to see!'
      },
      creativity: 'Creativity'
    },
    function: {
      tab: {
        tabOperate: {
          title: 'Tab Operation',
          addTab: 'Add Tab',
          addTabDesc: 'To about page',
          closeTab: 'Close Tab',
          closeCurrentTab: 'Close Current Tab',
          closeAboutTab: 'Close "About" Tab',
          addMultiTab: 'Add Multi Tab',
          addMultiTabDesc1: 'To MultiTab page',
          addMultiTabDesc2: 'To MultiTab page(with query params)'
        },
        tabTitle: {
          title: 'Tab Title',
          changeTitle: 'Change Title',
          change: 'Change',
          resetTitle: 'Reset Title',
          reset: 'Reset'
        }
      },
      multiTab: {
        routeParam: 'Route Param',
        backTab: 'Back function_tab'
      },
      toggleAuth: {
        toggleAccount: 'Toggle Account',
        authHook: 'Auth Hook Function `hasAuth`',
        superAdminVisible: 'Super Admin Visible',
        adminVisible: 'Admin Visible',
        adminOrUserVisible: 'Admin and User Visible'
      },
      request: {
        repeatedErrorOccurOnce: 'Repeated Request Error Occurs Once',
        repeatedError: 'Repeated Request Error',
        repeatedErrorMsg1: 'Custom Request Error 1',
        repeatedErrorMsg2: 'Custom Request Error 2'
      }
    },
    alova: {
      scenes: {
        captchaSend: 'Captcha Send',
        autoRequest: 'Auto Request',
        visibilityRequestTips: 'Automatically request when switching browser window',
        pollingRequestTips: 'It will request every 3 seconds',
        networkRequestTips: 'Automatically request after network reconnecting',
        refreshTime: 'Refresh Time',
        startRequest: 'Start Request',
        stopRequest: 'Stop Request',
        requestCrossComponent: 'Request Cross Component',
        triggerAllRequest: 'Manually Trigger All Automated Requests'
      }
    },
    projectManage: {
      failedBug: {
        bugList: 'Bug List',
        pendingAnalysisList: 'Pending Analysis List',
        hasAnalysis: 'Analyzed',
        bugId: 'Bug ID',
        bugTitle: 'Bug Title',
        bugCurrentStatus: 'Bug Current Status',
        bugCreateTime: 'Bug Create Time',
        bugLastResolver: 'Bug Last Resolver',
        bugQa: 'Bug QA',
        review: 'Review',
        projectId: 'Project ID',
        testFailDate: 'Test Fail Date',
        bugReviewStatus: 'Bug Review Status',
        reviewStatus: {
          reviewed: 'Reviewed',
          notReviewed: 'Not reviewed'
        },
        comment: {
          title: 'Bug Comments',
          addComment: 'Analysis',
          seqNo: 'Bug No.',
          commentDate: 'Comment Time',
          commentedBy: 'Commenter',
          failureReasonCategory: 'Failure Category',
          failureReason: 'Failure Reason',
          isCausedByFixing: 'Fixed Quality Issue',
          reasonRequired: 'Failure reason is required',
          suggestion: 'Suggestion',
          category: {
            '1': 'Did not fully review all issues',
            '12': 'New requirements raised',
            '2': 'QA not performed in UAT environment',
            '3': 'Non-functional UI optimization',
            '4': 'Compatibility across device models',
            '5': 'Additional independent issues raised',
            '6': 'Incomplete retest',
            '7': 'Issue not fully fixed',
            '8': 'Explanatory issue',
            '9': 'Issue truly raised only after explanation',
            '10': 'Release coordination between both sides',
            '11': 'Version issue'
          }
        }
      },
      bugDashboard: {
        title: 'Bug Dashboard',
        bannerLead: 'Sample data. Replace after wiring the project backend.',
        bannerText:
          'As of 24 Nov 2026, 108 sample bugs over about 6 weeks (13 Oct 2026 to 24 Nov 2026). Modules, people and titles are for demonstration only.',
        overview: 'Overview',
        overviewHint:
          'Active, overdue and fix efficiency for the current filters. SLA: S1 > 1 day, S2 > 3 days, S3 > 5 days, S4 > 10 days while still active.',
        advice: 'Follow-up advice',
        kpiActive: 'Active bugs',
        kpiOpen: 'Open',
        kpiToday: 'New / resolved today',
        kpiTodayHint: 'By opened and resolved dates',
        kpiHigh: 'Open S1/S2',
        kpiHighHint: 'S1/S2 not yet closed',
        kpiOverdue: 'Overdue',
        kpiOverdueHint: 'Active bugs only',
        kpiAvg: 'Average fix time',
        kpiAvgHint: 'Based on resolved or closed bugs',
        kpiAvgEmpty: 'No resolved samples yet',
        kpiReopen: 'Reactivated rate',
        kpiReopenEmpty: 'No samples yet',
        trend: 'New vs resolved trend',
        trendCaption: 'A widening gap means fixes are lagging; a narrowing gap means the backlog is converging.',
        cumNew: 'Cumulative new',
        cumRes: 'Cumulative resolved',
        backlog: 'Open backlog',
        dailyNet: 'Daily net change',
        distribution: 'Distribution',
        bySeverity: 'By severity',
        byStatus: 'By status',
        byModule: 'By module',
        owners: 'Assignee ranking',
        ownersCaption:
          'Sorted by overdue count, highest first. Active bugs belong to vendor developers; resolved bugs awaiting verification belong to bank testers.',
        owner: 'Assignee',
        role: 'Role',
        open: 'Open',
        overdue: 'Overdue',
        avgAge: 'Average age',
        reopened: 'Reactivated',
        aging: 'Aging',
        agingCaption: 'Active bugs only, bucketed by days in the current cycle and stacked by severity.',
        list: 'Overdue and high-risk list',
        listCaption: 'Overdue age is highlighted in red. Nudge copies a Chinese reminder for the assignee.',
        copy: 'Nudge',
        copied: 'Copied',
        copyFail: 'Copy failed. Please copy the text below manually.',
        reset: 'Reset filters',
        project: 'Project',
        projectPlaceholder: 'Select a project',
        module: 'Module',
        severity: 'Severity',
        assignee: 'Assignee',
        dateRange: 'Date range',
        allModules: 'All modules',
        allAssignees: 'All assignees',
        sort: 'Sort',
        connect: 'Connect real data',
        connectStep1Title: 'Load data from this system backend',
        connectStep1:
          'The page should call /projectManage/bugDashboard/getBugList through the existing request instance. Do not call ZenTao REST from the browser or create a separate request client.',
        connectStep2Title: 'Replace the sample data',
        connectStep2:
          'Set VITE_BUG_DASHBOARD_USE_MOCK=N and use the backend snapshot. This page only displays data and copies nudge text. Do not call assign or review write APIs.',
        connectStep3Title: 'Refresh regularly',
        connectStep3:
          'Refresh on each workday. Use the filters for project, module, severity, assignee and date range in stand-ups.'
      },
      projectPlan: {
        title: 'Project Plan',
        common: {
          cancel: 'Cancel',
          save: 'Save',
          delete: 'Delete',
          edit: 'Edit',
          confirm: 'Confirm',
          confirmDelete: 'Confirm Delete',
          done: 'Done',
          retry: 'Retry',
          filterBar: 'Filters & Toolbar',
          collapse: 'Collapse',
          expand: 'Expand'
        },
        view: { table: 'Plan Table', gantt: 'Gantt', kanban: 'Kanban' },
        zoom: { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' },
        filter: { project: 'Project', plan: 'Plan', milestone: 'Milestone', owner: 'Owner', all: 'All' },
        metric: {
          milestones: 'Milestones',
          tasks: 'Tasks',
          done: 'Done / Total',
          est: 'Est. Hours',
          actual: 'Actual Hours',
          variance: 'Variance',
          overdue: 'Overdue'
        },
        toggle: { strictDependency: 'Strict Dependency', strictAdminOnly: 'Admin only' },
        baseline: {
          select: 'Compare Baseline',
          none: 'No baseline',
          overlay: 'Overlay baseline',
          save: 'Save as baseline',
          namePlaceholder: 'Baseline name (optional)',
          saved: 'Baseline {label} {name} saved'
        },
        action: {
          addPlan: 'New Plan',
          renamePlan: 'Rename',
          deletePlan: 'Delete Plan',
          addMilestone: 'Add Milestone',
          addTask: 'Add Task',
          export: 'Export Excel',
          fullscreen: 'Fullscreen',
          exitFullscreen: 'Exit Fullscreen'
        },
        override: {
          title: 'Admin Override',
          reason: 'Override Reason',
          confirm: 'Confirm Override',
          hint: 'The reason will be recorded in the audit log',
          actionText: 'Change {code} from "{from}" to "{to}"',
          success: 'Changed (admin override)'
        },
        log: { title: 'Status Changes', empty: 'No status changes yet', overrideTag: 'Override' },
        worklog: {
          title: 'Worklog',
          add: 'Add',
          date: 'Date',
          hours: 'Hours (h)',
          note: 'Note',
          empty: 'No worklog records',
          saved: 'Worklog saved',
          deleteConfirm: 'Delete this worklog record?'
        },
        compare: {
          title: 'Baseline Compare',
          titleSuffix: 'vs baseline',
          kind: 'Kind',
          code: 'Code',
          name: 'Name',
          bStart: 'Baseline Start',
          cStart: 'Current Start',
          dStart: 'Start Offset',
          bEnd: 'Baseline End',
          cEnd: 'Current End',
          dEnd: 'End Offset',
          bEst: 'Baseline Est.',
          cEst: 'Current Est.',
          dEst: 'Est. Change',
          actual: 'Current Actual',
          new: 'Added',
          removed: 'Removed',
          changed: 'Changed',
          same: 'Same',
          summary: 'Added {added} · Removed {removed} · Changed {changed} · Same {same}',
          dayUnit: 'd'
        },
        status: {
          wait: 'Not Started',
          doing: 'In Progress',
          pause: 'Paused',
          done: 'Pending Review',
          closed: 'Completed',
          cancel: 'Cancelled'
        },
        msStatus: { pending: 'Not Started', active: 'In Progress', achieved: 'Achieved', delayed: 'Delayed' },
        refStatus: {
          allDone: 'All tasks done',
          allCancel: 'All tasks cancelled',
          partial: 'Tasks in progress',
          notStarted: 'Tasks not started'
        },
        empty: {
          noProject: 'No available projects',
          noPlan: 'No plan in this project yet',
          pickPlan: 'Please select a plan first',
          noMembers: 'No team members in this project; cannot assign an owner',
          noMilestone: 'No milestones yet; add one first',
          noTask: 'No tasks',
          noMatch: 'No data under current filters'
        },
        rule: {
          badFlow: '"{from}" cannot change to "{to}" directly',
          depBlocked: 'Predecessor not done: {tasks}; cannot start yet',
          linkedProgress: 'Progress linked to ',
          linkedStatus: 'Status linked to "{status}"',
          formIncomplete: 'Please complete the task form',
          deleteTaskHint: 'Deleting will clean up predecessors referencing it and its worklogs'
        },
        table: {
          item: 'Milestone / Task',
          milestone: 'Milestone',
          owner: 'Owner',
          start: 'Start',
          end: 'End',
          hours: 'Actual / Est. (Var.)',
          progress: 'Progress',
          status: 'Status',
          priority: 'Priority',
          preds: 'Predecessors',
          overdue: 'Overdue',
          actions: 'Actions'
        },
        ms: {
          dueDate: 'Due Date',
          deleteConfirm: 'Delete this milestone?',
          deleteCascade:
            'This will also delete {count} tasks under it with their worklogs and dependencies; unrecoverable'
        },
        plan: {
          deleteConfirm:
            'All milestones, tasks, worklogs, baselines and logs under this plan will be deleted; unrecoverable',
          namePlaceholder: 'Enter plan name'
        },
        sheet: { tasks: 'Tasks', gantt: 'Gantt', compare: 'Baseline Compare', days: 'Days', progress: 'Progress %' },
        gantt: {
          today: 'Today',
          hint: 'Drag bars to change dates; drag from an endpoint to another bar to create a predecessor; click a milestone row to edit',
          baselineHint: 'The gray thin bars show the selected baseline schedule'
        },
        overdue: { yes: 'Overdue' },
        err: {
          generic: 'Operation failed, please retry',
          loadFail: 'Failed to load data',
          E7001: 'No permission for this operation',
          E7002: 'Invalid parameters',
          E7003: 'Data was modified by someone else, please refresh and retry',
          E7004: 'Record does not exist or was deleted',
          E7101: 'Cannot change to that status directly',
          E7102: 'Predecessor not done; cannot start yet',
          E7103: 'Please enter the override reason',
          E7104: 'Dependency creates a cycle or crosses plans',
          E7105: 'Milestone still has tasks; confirm cascade delete',
          E7106: 'End date cannot be earlier than start date',
          E7201: 'Invalid worklog hours',
          E7202: 'No permission for this worklog record'
        },
        export: {
          noData: 'No data to export under current filters',
          success: 'Excel exported',
          fail: 'Export failed; please retry or try another browser',
          date: 'Exported at ',
          filterLabel: 'Filter: ',
          zoomLabel: 'Gantt zoom: ',
          tooManyColumns: 'Too many columns at this zoom; week/month recommended'
        },
        form: {
          name: 'Task Name',
          nameRequired: 'Please enter the task name',
          milestone: 'Milestone',
          owner: 'Owner',
          dates: 'Start / End',
          estHours: 'Est. Hours (h)',
          progress: 'Progress (%)',
          status: 'Status',
          preds: 'Predecessors',
          priority: 'Priority'
        }
      },
      projectMember: {
        title: 'Project Members',
        backToDist: '← Back to Staff Project Distribution',
        jumpedTitle: 'Jumped from "Staff Project Distribution"',
        jumpedDesc: 'Clicked the header "{project}" and opened here. Query carried over: {url}.',
        project: 'Project',
        projectPlaceholder: 'Select project',
        postName: 'Post Name',
        postNamePlaceholder: 'View a post name across the project',
        postNameOption: '{name} ({n})',
        noProjects: 'No maintainable projects yet. Please add them in "Department Projects" first',
        goDeptProject: 'Go to "Department Projects"',
        loadFail: 'Load failed',
        retry: 'Retry',
        summary:
          '{invested} invested members · {attached} attached · {unassigned} unassigned · {over} over-count posts',
        tabMembers: 'Member Maintenance',
        tabStats: 'Statistics',
        stats: {
          tableTitle: '{project} · Group / Post Headcount',
          expandAll: 'Expand All',
          collapseAll: 'Collapse All',
          colName: 'Group / Post',
          colHeadcount: 'Headcount',
          colAttached: 'Attached',
          colDelta: 'Under / Over',
          colRatio: 'Share',
          colFte: 'FTE',
          colAvg: 'Avg. Allocation',
          groupTag: 'subtotal',
          totalTag: 'attached posts',
          unassignedRow: 'Unassigned',
          totalRow: 'Project Total',
          investedRow: 'Total (attached + unassigned)',
          full: 'Full',
          lack: 'Under {n}',
          over: 'Over {n}',
          note: 'Only on-duty members are counted; share = count ÷ invested members (attached + unassigned); FTE = sum of member allocation ratios (1.00 = one full-time); avg. allocation = FTE ÷ count; over-count is advisory only.',
          empty: '{project} has no groups or invested members yet.',
          donutTitle: 'Count Share',
          byGroup: 'By Group',
          byPost: 'By Post',
          donutCenterLabel: 'Invested members',
          donutEmpty: '{project} has no invested members to chart.',
          donutNote:
            'Hover for count and percent; click a slice to dim others, click again to clear; gray is "Unassigned"; with more than 6 groups, the rest merge into "Other groups".',
          valueText: '{n} · {pct}%',
          otherGroups: 'Other groups'
        },
        tree: {
          title: 'Team Groups · Posts',
          addGroup: 'Add Group',
          addPost: '＋Post',
          edit: 'Edit',
          delete: 'Delete',
          moveUp: '↑',
          moveDown: '↓',
          noPost: 'No posts in this group yet',
          hint: 'Numbers are "attached / headcount" and count on-duty members only. Over-count is highlighted in red, advisory only.',
          over: 'Over',
          groupSummary: '{posts} posts · {attached}/{headcount}',
          headcountLabel: 'attached/headcount'
        },
        empty: {
          noGroup:
            '{project} has no team groups yet. Add groups, or copy the structure from an existing project (posts and headcount included, members not).',
          copySource: 'Copy structure source',
          copyStructure: 'Copy Structure'
        },
        member: {
          pickFirst: 'Select a group or post on the left first',
          allPosts: ' (all posts)',
          postNameTitle: 'Post: {name} (all groups)',
          postNameSummary: '{n} attached in project',
          emptyPostName: 'No members attached under this post name in this project.',
          summary: 'Attached {n} / headcount {hc}, advisory only',
          summaryOver: 'Attached {n} / headcount {hc} (over {over}), advisory only',
          groupSummary: 'Attached {n} / headcount {hc}',
          add: 'Add Members',
          remove: 'Remove',
          readonly: 'Read-only',
          colMember: 'Member',
          colTeam: 'Team',
          colInvest: '{project} Allocation',
          colGroup: 'Group',
          colPost: 'Post',
          colAction: 'Action',
          emptyPost:
            'No members in this post yet. Click "Add Members" at the top right; candidates come from on-duty members allocated to this project in Staff Project Distribution.',
          emptyGroup: 'No members in this group yet.'
        },
        unassigned: {
          title: 'Unassigned members in this project ({n})',
          hint: 'Allocation to {project} > 0, but not attached to any post yet',
          attach: 'Attach to "{post}"',
          pickPostFirst: 'Select a post first',
          allAttached: 'All allocated members of {project} are attached to posts.'
        },
        modal: {
          groupAddTitle: 'Add Group ({project})',
          groupEditTitle: 'Edit Group',
          groupName: 'Group name (1-50 chars, unique within project)',
          groupNamePlaceholder: 'e.g. R&D Team',
          postAddTitle: 'Add Post ({group})',
          postEditTitle: 'Edit Post',
          postName: 'Post name (1-50 chars, unique within group)',
          postNamePlaceholder: 'e.g. Backend Dev',
          headcount: 'Headcount (required, 1-999; over-count advisory only)',
          headcountPlaceholder: 'e.g. 3',
          deleteGroupTitle: 'Delete group "{name}"?',
          deleteGroupWithPosts: 'No members in this group; its {n} empty posts will be deleted together.',
          deleteGroupNoPosts: 'No posts in this group; it can be deleted directly.',
          deletePostTitle: 'Delete post "{name}"?',
          deletePostEmpty: 'No members in this post; it can be deleted directly.',
          blockedTitle: 'Cannot delete',
          blockedGroup: 'E7423 Group "{name}" still has {n} members and cannot be deleted. Remove them first.',
          blockedPost:
            'E7424 Post "{name}" still has {n} members and cannot be deleted. Remove them (or move them to other posts) first.',
          blockedOk: 'Got it',
          removeTitle: 'Remove member?',
          removeContent:
            'Remove {member} from "{path}". Their allocation to {project} stays; they will return to "unassigned members".',
          removeConfirm: 'Remove',
          add: {
            title: 'Add Members → {path}',
            searchPlaceholder: 'Filter by name',
            colMember: 'Member',
            colTeam: 'Team',
            colInvest: '{project} Allocation',
            colCurrent: 'Current post',
            currentPostNone: 'Unassigned',
            currentPostMove: '{path} (will be moved)',
            addNote:
              'Candidates only include on-duty members with allocation > 0 to {project} in Staff Project Distribution. Another {n} on-duty members have 0 allocation to this project and are not listed. One member can hold only one post per project: members already in other posts will be moved on add.',
            addMoveNote: ' ({n} will be moved)',
            addOver: 'After add: {n} / headcount {hc}, {over} over-count',
            addOverNote: ' (advisory only, not blocked)',
            addNone: 'No members to add',
            confirmAdd: 'Add ({n})'
          }
        },
        dist: {
          attached: 'Attached {m}/{n}',
          openMember: 'Open "Project Members" with {project}',
          zeroConfirmTitle: 'Saving will also delete member details',
          zeroConfirmBody:
            'The allocation of {member} to {project} will be set to 0. By the rule, their member details under this project will be deleted directly:',
          zeroConfirmNote:
            'Even if the allocation is set back above 0 later, the post will not be restored; they will appear in the "unassigned members" list of Project Members.',
          zeroConfirmButton: 'Save and delete details',
          removedMembers: 'Saved; {n} member details were deleted together'
        },
        errors: {
          E7421: 'A group with the same name already exists in this project',
          E7422: 'A post with the same name already exists in this group',
          E7423: 'The group still has on-duty members and cannot be deleted',
          E7424: 'The post still has on-duty members and cannot be deleted',
          E7425:
            'Some members are no longer in this project, have 0 allocation, or are disabled. Please refresh and retry',
          E7426: 'The project is disabled, deleted, or a category project; details cannot be maintained',
          E7427: 'The group or post does not exist (maybe already deleted). Please refresh',
          E7428: 'Headcount is required and must be an integer between 1 and 999',
          E3008: 'No permission for this operation',
          E7002: 'Invalid parameters'
        }
      }
    },
    scheduleManage: {
      schedulerJob: {
        jobName: 'Job Name',
        scriptName: 'Script File',
        description: 'Description',
        period: 'Schedule',
        periodType: 'Period Type',
        periodInterval: 'Interval',
        frequency: 'Frequency',
        logLevel: 'Log Level',
        periodUnit: {
          second: 'second(s)',
          minute: 'minute(s)',
          hour: 'hour(s)',
          day: 'day(s)',
          week: 'week(s)',
          month: 'month(s)',
          quarter: 'quarter(s)',
          year: 'year(s)'
        },
        firstRun: 'First Run',
        firstRunDate: 'First Run Date',
        firstRunTime: 'First Run Time',
        lastRun: 'Last Run',
        lastRunStatus: 'Last Run Status',
        createBy: 'Created By',
        createTime: 'Created Time',
        updateBy: 'Updated By',
        updateTime: 'Updated Time',
        detail: 'Detail',
        addJob: 'Add Scheduler Job',
        editJob: 'Edit Scheduler Job',
        deleteConfirm: 'Confirm deleting this scheduler job',
        enabled: 'Enabled Status',
        enabledOn: 'Enabled',
        enabledOff: 'Disabled',
        running: 'Running Status',
        runningTrue: 'Running',
        runningFalse: 'Idle',
        start: 'Start',
        stop: 'Stop',
        runLog: 'Run Logs',
        triggerType: 'Trigger',
        triggerManual: 'Manual',
        triggerScheduled: 'Scheduled',
        logStatus: 'Status',
        statusSuccess: 'Success',
        statusFailed: 'Failed',
        statusNone: 'Never Run',
        startTime: 'Start Time',
        endTime: 'End Time',
        output: 'Output',
        download: 'Download Full Log',
        noLogFileTip: 'The log file of this record no longer exists, showing the output summary from the list',
        totalLines: 'Total Lines',
        scrollUpTip: 'Scroll up to load earlier logs',
        loadEarlier: 'Load earlier',
        pollingTip: 'Auto-loading new logs (3s)',
        loadingMore: 'Loading...'
      },
      scriptManage: {
        scriptName: 'Script Name',
        scriptPath: 'Script Path',
        scriptPathPlaceholder: 'Repo-relative path, e.g. app/schedulerJob/xxx/jobs/xxx.py',
        uploadScript: 'Upload Script',
        selectFile: 'Select File',
        uploadTip: 'Only .py files are supported',
        description: 'Description',
        paramCount: 'Params',
        params: 'Parameter Definitions',
        paramRequired: 'Params: name / description / type are all required in each row (remove unused rows)',
        paramName: 'Name',
        paramDescription: 'Description',
        paramType: 'Type',
        optional: 'Optional',
        mandatory: 'Required',
        defaultValue: 'Default',
        createBy: 'Created By',
        createTime: 'Created Time',
        updateBy: 'Updated By',
        updateTime: 'Updated Time',
        detail: 'Detail',
        addScript: 'Add Script',
        editScript: 'Edit Script',
        deleteConfirm: 'Confirm deleting this script'
      }
    },
    proNaive: {
      form: {
        basic: {
          title: 'Basic Example',
          appName: 'ApplicationName',
          appStatus: 'ApplicationStatus',
          createTime: 'CreateTime',
          responseDate: 'ResponseDate',
          specificationInfo: 'SpecificationInfo',
          specificate: 'Specificate',
          specificationName: 'SpecificationName',
          specificationValue: 'SpecificationValue',
          specificationColorRed: 'Red',
          specificationColorOrange: 'Orange',
          addSpecificateItem: 'Add Specificate Item',
          fillValue: 'FillValue',
          reset: 'Reset',
          submit: 'Submit',
          add: 'Add',
          delete: 'Delete',
          color: 'Color',
          normal: 'Normal',
          anomaly: 'Anomaly'
        },
        query: {
          title1: 'Query Example, which expands by default',
          title2: 'Query Example, which fold by default, and two lines are retained when folding',
          appName: 'ApplicationName',
          appStatus: 'ApplicationStatus',
          createTime: 'CreateTime',
          responseDate: 'ResponseDate',
          endDate: 'EndDate',
          field: 'Field'
        },
        step: {
          title: 'Step Form',
          step1: {
            title: 'Form 1',
            field: 'Form 1 field',
            nextStep: 'Next Step'
          },
          step2: {
            title: 'Form 2',
            field: 'Form 2 field',
            prevStep: 'Prev Step',
            submit: 'Submit'
          }
        }
      },
      table: {
        remote: {
          filterCondition: 'Filter Condition',
          name: 'Name',
          createTime: 'CreateTime',
          responseTime: 'ResponseTime',
          title: 'Remote Loading',
          replicableText: 'Replicable Text',
          tags: 'Tags',
          dateFormatting: 'Date Formatting',
          image: 'Image'
        },
        rowEdit: {
          title: 'Edit Table',
          reset: 'Reset',
          submit: 'Submit',
          edit: 'Edit',
          delete: 'Delete',
          save: 'Save',
          task: 'Task',
          score: 'Score',
          time: 'Time',
          name: 'Name',
          action: 'Action'
        }
      }
    },
    manage: {
      onlineUpdate: {
        title: 'System Online Update',
        overview: {
          title: 'Overview',
          frontTarget: 'Frontend Target',
          distKind: 'dist Type (Confirmed)',
          frontVersion: 'Current Frontend Version',
          staticService: 'Static Service',
          backDir: 'Backend Directory',
          backCommit: 'Current Commit',
          omsService: 'oms Service',
          updaterUnit: 'updater Unit',
          running: 'Running (pm2 / serve :4000)',
          restarting: 'Restarting',
          notRunning: 'Not Running',
          notConfigured: 'Not Configured',
          standby: 'Standby (oneshot)'
        },
        mutex: {
          idleTitle: 'Mutex Idle',
          idleBody:
            "Frontend publish and backend update share one global lock; while either is running, the other side's buttons are disabled.",
          busyTitle: 'Mutex Occupied',
          busyBody:
            '{operator} is running "{type}", started at {startedAt}. The other side\'s buttons are disabled to avoid concurrent file changes.',
          typeFrontend: 'Frontend Publish',
          typeBackend: 'Backend Update'
        },
        layoutError: 'Startup/layout check failed: {msg}. Write operations are disabled; oms itself is still running',
        front: {
          title: 'Frontend Update',
          sourceFolder: 'Select folder / multiple files (auto-compress)',
          sourceZip: 'Select zip (no re-compression)',
          dropHint:
            'Drop a zip or folder here, or click to select. A zip is verified and uploaded directly; folders are compressed in the browser before upload.',
          ignoreMap: 'Ignore *.map (smaller; turn off if the release needs sourcemaps)',
          rejectReserved:
            'The upload package must not contain Soybean-backend, tempFile, uploadFile, updater or dist_releases (directories that sit next to dist on the server).',
          processing: 'Processing…',
          compress: 'Browser-side compression',
          compressProgress: 'fflate streaming compression (Web Worker): {done} / {total} files',
          compressDone: '{count} files: {raw} → {zip}, saved {pct}% (ratio {ratio}×)',
          compressSkip: 'Already a zip; skipping compression, computing sha256 directly',
          sha256: 'sha256',
          hashing: 'Hashing… (@noble/hashes incremental fallback on HTTP)',
          hashDone: 'Hash complete: {hash}',
          hashWait: 'Waiting for compression',
          upload: 'Chunked upload',
          chunkOk: 'Chunk {done} / {total} confirmed (2MB, concurrency 3)',
          chunkRetry: 'Chunk {index} failed, retried {retried}/3 then succeeded',
          uploadDone: 'Upload complete, backend precheck passed',
          uploadWait: 'Waiting',
          uploadPaused: 'Upload paused after failure; re-selecting the same file resumes from confirmed chunks',
          speed: 'Speed {speed}, ~{eta} remaining',
          retryCount: 'Retried {count} times',
          resume: 'Resume',
          precheckColItem: 'Backend Precheck Item',
          precheckColResult: 'Result',
          precheckColNote: 'Note',
          precheckMagic: 'zip magic & size',
          precheckSha: 'sha256 match',
          precheckIndex: 'index.html present, asset refs complete',
          precheckReserved: 'No reserved names',
          precheckDisk: 'Disk space',
          precheckLayout: 'dist layout check (startup)',
          publish: 'Publish',
          publishing: 'Publishing…',
          reselect: 'Select files again',
          progressTitle: 'Publish progress',
          statusLabel: 'Status',
          okTitle: 'Published',
          okBody:
            'New version is live. Please hard-refresh the page; the built-in update detector will also notify other online users. If the API says the static service did not follow the symlink, an extra manual pm2 restart (not done by backend) is shown.',
          rollbackTitle: 'Automatically switched back to the previous version',
          rollbackBody: 'Verification failed, the live site is still the previous version; error code E6206.',
          failTitle: 'Publish failed'
        },
        frontPrecheck: {
          magic: 'zip magic & size',
          sha: 'sha256 match',
          index: 'index.html present, asset refs complete',
          reserved: 'No reserved names',
          disk: 'Disk space',
          layout: 'dist layout check (startup)'
        },
        back: {
          title: 'Backend Update',
          colIndex: '#',
          colKind: 'Kind',
          colCmd: 'Command',
          optFetchFirst: 'Run git fetch origin first (recommended; default off)',
          optKeepLocalConfig: 'Keep server-local config, restore after reset (recommended)',
          optAutoRollback: 'Auto rollback on failure (recommended)',
          optFetchHint:
            'Without fetch, step ② resets to the stale local origin/main ref and ③ then catches up; with fetch on, it fetches first and then resets, giving a cleaner intermediate state.',
          recheck: 'Re-run precheck',
          precheckColItem: 'Precheck Item',
          precheckColResult: 'Result',
          precheckColNote: 'Note',
          precheckRepo: 'Backend directory is a git repo with the correct path',
          precheckCopy: 'updater runtime copy',
          precheckUnit: 'systemd unit / sudoers',
          precheckVersion: 'updater version',
          precheckRepoScript: 'Repo contains tools/online_updater/online_updater.py',
          precheckParentWritable: 'hbs can write to /app/hbs/oms',
          precheckCreds: 'git credentials usable non-interactively',
          precheckPip: 'python3 -m pip available',
          precheckDirty: 'Modified tracked files',
          precheckAhead: 'Commits ahead of origin/main',
          precheckDiskLock: 'Disk space / other update tasks',
          rootCmdsHint:
            'If the systemd unit or sudoers is missing, the precheck fails and shows the copy-and-paste commands above (root required; the runtime copy does not need to be copied manually).',
          copyCmds: 'Copy',
          copied: 'Copied',
          errE6108:
            'tools/online_updater/online_updater.py is not in the repo yet. First deploy the backend code containing this page and the updater with the existing process and restart oms, then use this page. Do not fabricate the script in the page.',
          run: 'Run update…',
          running: 'Updating…',
          progressTitle: 'Update progress',
          okTitle: 'Update succeeded',
          okBody:
            'Process alive, port listening, /docs passed 3 times in a row, disk HEAD matches the expected commit.',
          okBoot: 'Runtime updater copy bootstrapped from the current repo.',
          syncOk: 'updater synced from {from} to {to}; takes effect on the next oms-updater start.',
          syncSkip: 'updater already identical, sync skipped.',
          syncFail:
            'updater sync failed (E6105), but the backend update itself succeeded; the deployed file stays at the previous version.',
          rbTitle: 'Update failed, automatically rolled back',
          rbBeforeRestart:
            'The failure happened before step ⑤; the old process kept running and was not restarted. Dependencies may be half-updated.',
          rbAfterRestart: 'Rolled back to the pre-update commit and restarted; the old-version probe passed.',
          noSync: 'updater not synced, the deployed copy stays at the previous version {version}.',
          failTitle: 'Update failed, auto-rollback not enabled',
          failBody:
            'The worktree has been modified by reset / pull; please contact the administrator to follow the emergency procedure.',
          rbFailTitle: 'Rollback also failed, manual intervention required',
          rbFailBody:
            'Please contact the administrator to handle it on the server as user hbs following the emergency procedure.',
          stalledTitle: 'updater heartbeat lost',
          stalledBody: 'Please contact the administrator.'
        },
        confirm: {
          title: 'Confirmation',
          password: 'Current login password',
          cancel: 'Cancel',
          frontBody:
            'The uploaded new version will be extracted to /app/hbs/oms/dist_releases, then the /app/hbs/oms/dist symlink is atomically switched; the old target /home/dev/oms/dist is untouched and never written to, no service is restarted, and Soybean-backend is not touched. Enter your current login password for backend verification.',
          frontOk: 'Confirm & publish',
          backBody:
            'The five commands above will run in order; the service will restart and the page will briefly disconnect then auto-recover; current commit is {headSha}. Enter your current login password for backend verification.',
          backOk: 'Confirm & run',
          rollbackFrontBody:
            'The /app/hbs/oms/dist symlink will be switched to {path}. No service restart, nothing written into /home/dev/oms/dist. If the target is the original link directory, it is only switched back, never written to. Enter your current login password for backend verification.',
          rollbackOk: 'Confirm rollback',
          rollbackBackBody:
            'The backend will be rolled back to the pre-update commit {oldSha}: git reset --hard that commit, dependencies reinstalled per the old requirements, and oms restarted; the page will briefly disconnect. Enter your current login password for backend verification.'
        },
        history: {
          title: 'Version History & Rollback',
          tabFront: 'Frontend',
          tabBack: 'Backend',
          colVersion: 'Version',
          colLocation: 'Location / Note',
          colTime: 'Time',
          colOperator: 'Operator',
          colResult: 'Result',
          colCurrent: 'Current',
          colCommit: 'commit',
          colSubject: 'Subject',
          currentMark: '● Current',
          viewLog: 'View log',
          rollbackFrontRow: 'Roll back to this version',
          rollbackFrontPrev: 'Roll frontend back to previous version',
          rollbackBack: 'Roll back to pre-update',
          hint: 'The frontend rollback list contains versions kept in dist_releases plus the initial backup /home/dev/oms/dist (tagged "original link target, owned by root, switch back only, never written to"); switching the symlink back requires no restart. The backend rollback is git reset --hard to the old commit → reinstall dependencies → restart → probe, and only commits present in the task records can be selected.',
          originalTarget: 'Original link target, owned by root, switch back only, never written to'
        },
        audit: {
          title: 'Audit Log',
          colTime: 'Time',
          colAction: 'Action',
          colTarget: 'Target',
          colResult: 'Result',
          colOperator: 'Operator',
          colIp: 'IP',
          actionFrontendPublish: 'Frontend publish',
          actionFrontendRollback: 'Frontend rollback',
          actionBackendRun: 'Backend update',
          actionBackendRollback: 'Backend rollback',
          actionBootstrap: 'Bootstrap updater',
          actionSync: 'Sync updater',
          hint: 'The audit records operator, IP, actions (including updater bootstrap and sync), parameter summaries (boolean options, sha256 and updater versions only) and results; passwords and tokens never enter the database or logs.'
        },
        risk: {
          title: 'Directory Layout & Risks',
          colScene: 'Scenario',
          colAsIs: 'Current',
          colHow: 'Publish method'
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
          wait: 'Waiting',
          process: 'Running',
          finish: 'Done',
          error: 'Failed',
          skip: 'Skipped'
        },
        tag: {
          fixed: 'Fixed',
          suggested: 'Suggested',
          rollback: 'Rollback'
        },
        poll: {
          restarting: 'Service restarting, waiting for recovery…',
          timeout: 'Timed out waiting for the service to recover; please refresh later, or contact the administrator'
        },
        log: {
          copy: 'Copy',
          download: 'Download',
          filter: 'Filter log by keyword',
          truncated: 'Only the most recent 5000 lines are shown'
        },
        empty: {
          noAuth: 'No permission to view System Online Update',
          noHistory: 'No version records yet',
          noAudit: 'No audit records yet',
          noRollback: 'No previous version to roll back to',
          loadFail: 'Load failed',
          retry: 'Retry'
        },
        error: {
          E6001: 'No permission',
          E6002: 'Confirmation failed; please check your current login password',
          E6003: 'Invalid parameters',
          E6101: 'Another update task is running; wait for it to finish and try again',
          E6102: 'updater not running or failed to trigger',
          E6103: 'The deployed updater version is below the minimum required; running updates is disabled',
          E6104:
            'The new updater needs systemd or sudoers changes that are not in place yet; complete them per the instructions before updating',
          E6105:
            'updater sync failed, but the backend update itself succeeded; the deployed file stays at the previous version',
          E6106: 'oms-updater.service is not configured; run the unit creation and daemon-reload commands as root',
          E6107:
            'sudoers does not allow /bin/systemctl start --no-block oms-updater; append it as root per the instructions and validate',
          E6108:
            'tools/online_updater/online_updater.py is not in the repo yet. First deploy the backend code containing this page and the updater with the existing process and restart oms, then use this page',
          E6109: 'Bootstrapping the updater failed (permission, syntax, stdlib or write); update not triggered',
          E6201:
            'Startup/layout check failed: dist is not a symlink, or the backend directory is not side by side, or /app/hbs/oms is not writable. Write operations are disabled; oms itself still runs',
          E6202: 'zip verification failed (magic, size or sha256 mismatch)',
          E6203: 'zip contains illegal entries (path traversal, symlinks, over-limit or reserved names)',
          E6204: 'index.html missing or asset references incomplete',
          E6205: 'Insufficient disk space (need ≥ extracted size ×2 + 1 GB)',
          E6206: 'Post-publish verification failed; automatically switched back to the previous version',
          E6301: 'Command step failed',
          E6302: 'Step timed out',
          E6303: 'Post-restart probe failed',
          E6401: 'Update failed, automatically rolled back',
          E6402: 'Rollback failed, manual intervention required'
        }
      },
      common: {
        status: {
          enable: 'Enable',
          disable: 'Disable'
        }
      },
      role: {
        title: 'Role List',
        roleName: 'Role Name',
        roleCode: 'Role Code',
        roleStatus: 'Role Status',
        roleDesc: 'Role Description',
        menuAuth: 'Menu Auth',
        buttonAuth: 'Button Auth',
        superRoleReadonlyTip: 'R_SUPER is the built-in super role with full permissions, read-only',
        form: {
          roleName: 'Please enter role name',
          roleCode: 'Please enter role code',
          roleStatus: 'Please select role status',
          roleDesc: 'Please enter role description'
        },
        addRole: 'Add Role',
        editRole: 'Edit Role'
      },
      user: {
        title: 'User List',
        userName: 'User Name',
        userGender: 'Gender',
        nickName: 'Nick Name',
        userPhone: 'Phone Number',
        userEmail: 'Email',
        userStatus: 'User Status',
        userRole: 'User Role',
        userPassword: 'Initial Password',
        form: {
          userName: 'Please enter user name',
          userGender: 'Please select gender',
          nickName: 'Please enter nick name',
          userPhone: 'Please enter phone number',
          userEmail: 'Please enter email',
          userStatus: 'Please select user status',
          userRole: 'Please select user role',
          userPassword: 'Please enter initial password'
        },
        addUser: 'Add User',
        editUser: 'Edit User',
        gender: {
          male: 'Male',
          female: 'Female'
        }
      },
      menu: {
        home: 'Home',
        title: 'Menu List',
        id: 'ID',
        parentId: 'Parent ID',
        menuType: 'Menu Type',
        menuName: 'Menu Name',
        routeName: 'Route Name',
        routePath: 'Route Path',
        pathParam: 'Path Param',
        layout: 'Layout Component',
        page: 'Page Component',
        i18nKey: 'I18n Key',
        icon: 'Icon',
        localIcon: 'Local Icon',
        iconTypeTitle: 'Icon Type',
        order: 'Order',
        constant: 'Constant',
        keepAlive: 'Keep Alive',
        href: 'Href',
        hideInMenu: 'Hide In Menu',
        activeMenu: 'Active Menu',
        multiTab: 'Multi Tab',
        fixedIndexInTab: 'Fixed Index In Tab',
        query: 'Query Params',
        button: 'Button',
        buttonCode: 'Button Code',
        buttonDesc: 'Button Desc',
        menuStatus: 'Menu Status',
        form: {
          home: 'Please select home',
          menuType: 'Please select menu type',
          menuName: 'Please enter menu name',
          routeName: 'Please enter route name',
          routePath: 'Please enter route path',
          pathParam: 'Please enter path param',
          page: 'Please select page component',
          layout: 'Please select layout component',
          i18nKey: 'Please enter i18n key',
          icon: 'Please enter iconify name',
          localIcon: 'Please enter local icon name',
          order: 'Please enter order',
          keepAlive: 'Please select whether to cache route',
          href: 'Please enter href',
          hideInMenu: 'Please select whether to hide menu',
          activeMenu: 'Please select route name of the highlighted menu',
          multiTab: 'Please select whether to support multiple tabs',
          fixedInTab: 'Please select whether to fix in the tab',
          fixedIndexInTab: 'Please enter the index fixed in the tab',
          queryKey: 'Please enter route parameter Key',
          queryValue: 'Please enter route parameter Value',
          button: 'Please select whether it is a button',
          buttonCode: 'Please enter button code',
          buttonDesc: 'Please enter button description',
          menuStatus: 'Please select menu status'
        },
        addMenu: 'Add Menu',
        editMenu: 'Edit Menu',
        addChildMenu: 'Add Child Menu',
        type: {
          directory: 'Directory',
          menu: 'Menu'
        },
        iconType: {
          iconify: 'Iconify Icon',
          local: 'Local Icon'
        }
      }
    }
  },
  form: {
    required: 'Cannot be empty',
    userName: {
      required: 'Please enter user name',
      invalid: 'User name format is incorrect'
    },
    phone: {
      required: 'Please enter phone number',
      invalid: 'Phone number format is incorrect'
    },
    pwd: {
      required: 'Please enter password',
      invalid: '6-18 characters, including letters, numbers, and underscores'
    },
    confirmPwd: {
      required: 'Please enter password again',
      invalid: 'The two passwords are inconsistent'
    },
    code: {
      required: 'Please enter verification code',
      invalid: 'Verification code format is incorrect'
    },
    email: {
      required: 'Please enter email',
      invalid: 'Email format is incorrect'
    }
  },
  dropdown: {
    closeCurrent: 'Close Current',
    closeOther: 'Close Other',
    closeLeft: 'Close Left',
    closeRight: 'Close Right',
    closeAll: 'Close All',
    pin: 'Pin Tab',
    unpin: 'Unpin Tab'
  },
  icon: {
    themeConfig: 'Theme Configuration',
    themeSchema: 'Theme Schema',
    lang: 'Switch Language',
    fullscreen: 'Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    reload: 'Reload Page',
    collapse: 'Collapse Menu',
    expand: 'Expand Menu',
    pin: 'Pin',
    unpin: 'Unpin'
  },
  datatable: {
    itemCount: 'Total {total} items',
    fixed: {
      left: 'Left Fixed',
      right: 'Right Fixed',
      unFixed: 'Unfixed'
    }
  }
};

export default local;
