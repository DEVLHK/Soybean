/** The global namespace for the app */
declare namespace App {
  /** Theme namespace */
  namespace Theme {
    type ColorPaletteNumber = import('@sa/color').ColorPaletteNumber;

    /** NaiveUI theme overrides that can be specified in preset */
    type NaiveUIThemeOverride = import('naive-ui').GlobalThemeOverrides;

    /** Theme setting */
    interface ThemeSetting {
      /** Theme scheme */
      themeScheme: UnionKey.ThemeScheme;
      /** grayscale mode */
      grayscale: boolean;
      /** colour weakness mode */
      colourWeakness: boolean;
      /** Whether to recommend color */
      recommendColor: boolean;
      /** Theme color */
      themeColor: string;
      /** Theme radius */
      themeRadius: number;
      /** Other color */
      otherColor: OtherColor;
      /** Whether info color is followed by the primary color */
      isInfoFollowPrimary: boolean;
      /** Layout */
      layout: {
        /** Layout mode */
        mode: UnionKey.ThemeLayoutMode;
        /** Scroll mode */
        scrollMode: UnionKey.ThemeScrollMode;
      };
      /** Page */
      page: {
        /** Whether to show the page transition */
        animate: boolean;
        /** Page animate mode */
        animateMode: UnionKey.ThemePageAnimateMode;
      };
      /** Header */
      header: {
        /** Header height */
        height: number;
        /** Header breadcrumb */
        breadcrumb: {
          /** Whether to show the breadcrumb */
          visible: boolean;
          /** Whether to show the breadcrumb icon */
          showIcon: boolean;
        };
        /** Multilingual */
        multilingual: {
          /** Whether to show the multilingual */
          visible: boolean;
        };
        globalSearch: {
          /** Whether to show the GlobalSearch */
          visible: boolean;
        };
      };
      /** Tab */
      tab: {
        /** Whether to show the tab */
        visible: boolean;
        /**
         * Whether to cache the tab
         *
         * If cache, the tabs will get from the local storage when the page is refreshed
         */
        cache: boolean;
        /** Tab height */
        height: number;
        /** Tab mode */
        mode: UnionKey.ThemeTabMode;
        /** Whether to close tab by middle click */
        closeTabByMiddleClick: boolean;
      };
      /** Fixed header and tab */
      fixedHeaderAndTab: boolean;
      /** Sider */
      sider: {
        /** Inverted sider */
        inverted: boolean;
        /** Sider width */
        width: number;
        /** Collapsed sider width */
        collapsedWidth: number;
        /** Sider width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or 'top-hybrid-header-first' */
        mixWidth: number;
        /**
         * Collapsed sider width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or
         * 'top-hybrid-header-first'
         */
        mixCollapsedWidth: number;
        /** Child menu width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or 'top-hybrid-header-first' */
        mixChildMenuWidth: number;
        /** Whether to auto select the first submenu */
        autoSelectFirstMenu: boolean;
      };
      /** Footer */
      footer: {
        /** Whether to show the footer */
        visible: boolean;
        /** Whether fixed the footer */
        fixed: boolean;
        /** Footer height */
        height: number;
        /**
         * Whether float the footer to the right when the layout is 'top-hybrid-sidebar-first' or
         * 'top-hybrid-header-first'
         */
        right: boolean;
      };
      /** Watermark */
      watermark: {
        /** Whether to show the watermark */
        visible: boolean;
        /** Watermark text */
        text: string;
        /** Whether to use user name as watermark text */
        enableUserName: boolean;
        /** Whether to use current time as watermark text */
        enableTime: boolean;
        /** Time format for watermark text */
        timeFormat: string;
      };
      /** define some theme settings tokens, will transform to css variables */
      tokens: {
        light: ThemeSettingToken;
        dark?: {
          [K in keyof ThemeSettingToken]?: Partial<ThemeSettingToken[K]>;
        };
      };
    }

    interface OtherColor {
      info: string;
      success: string;
      warning: string;
      error: string;
    }

    interface ThemeColor extends OtherColor {
      primary: string;
    }

    type ThemeColorKey = keyof ThemeColor;

    type ThemePaletteColor = {
      [key in ThemeColorKey | `${ThemeColorKey}-${ColorPaletteNumber}`]: string;
    };

    type BaseToken = Record<string, Record<string, string>>;

    interface ThemeSettingTokenColor {
      /** the progress bar color, if not set, will use the primary color */
      nprogress?: string;
      container: string;
      layout: string;
      inverted: string;
      'base-text': string;
    }

    interface ThemeSettingTokenBoxShadow {
      header: string;
      sider: string;
      tab: string;
    }

    interface ThemeSettingToken {
      colors: ThemeSettingTokenColor;
      boxShadow: ThemeSettingTokenBoxShadow;
    }

    type ThemeTokenColor = ThemePaletteColor & ThemeSettingTokenColor;

    /** Theme token CSS variables */
    type ThemeTokenCSSVars = {
      colors: ThemeTokenColor & { [key: string]: string };
      boxShadow: ThemeSettingTokenBoxShadow & { [key: string]: string };
    };
  }

  /** Global namespace */
  namespace Global {
    type VNode = import('vue').VNode;
    type RouteLocationNormalizedLoaded = import('vue-router').RouteLocationNormalizedLoaded;
    type RouteKey = import('@elegant-router/types').RouteKey;
    type RouteMap = import('@elegant-router/types').RouteMap;
    type RoutePath = import('@elegant-router/types').RoutePath;
    type LastLevelRouteKey = import('@elegant-router/types').LastLevelRouteKey;

    /** The router push options */
    type RouterPushOptions = {
      query?: Record<string, string>;
      params?: Record<string, string>;
      force?: boolean;
    };

    /** The global header props */
    interface HeaderProps {
      /** Whether to show the logo */
      showLogo?: boolean;
      /** Whether to show the menu toggler */
      showMenuToggler?: boolean;
      /** Whether to show the menu */
      showMenu?: boolean;
    }

    /** The global menu */
    type Menu = {
      /**
       * The menu key
       *
       * Equal to the route key
       */
      key: string;
      /** The menu label */
      label: string;
      /** The menu i18n key */
      i18nKey?: I18n.I18nKey | null;
      /** The route key */
      routeKey: RouteKey;
      /** The route path */
      routePath: RoutePath;
      /** The menu icon */
      icon?: () => VNode;
      /** The menu children */
      children?: Menu[];
    };

    type Breadcrumb = Omit<Menu, 'children'> & {
      options?: Breadcrumb[];
    };

    /** Tab route */
    type TabRoute = Pick<RouteLocationNormalizedLoaded, 'name' | 'path' | 'meta'> &
      Partial<Pick<RouteLocationNormalizedLoaded, 'fullPath' | 'query' | 'matched'>>;

    /** The global tab */
    type Tab = {
      /** The tab id */
      id: string;
      /** The tab label */
      label: string;
      /**
       * The new tab label
       *
       * If set, the tab label will be replaced by this value
       */
      newLabel?: string;
      /**
       * The old tab label
       *
       * when reset the tab label, the tab label will be replaced by this value
       */
      oldLabel?: string;
      /** The tab route key */
      routeKey: LastLevelRouteKey;
      /** The tab route path */
      routePath: RouteMap[LastLevelRouteKey];
      /** The tab route full path */
      fullPath: string;
      /** The tab fixed index */
      fixedIndex?: number | null;
      /**
       * Tab icon
       *
       * Iconify icon
       */
      icon?: string;
      /**
       * Tab local icon
       *
       * Local icon
       */
      localIcon?: string;
      /** I18n key */
      i18nKey?: I18n.I18nKey | null;
    };

    /** Form rule */
    type FormRule = import('naive-ui').FormItemRule;

    /** The global dropdown key */
    type DropdownKey = 'closeCurrent' | 'closeOther' | 'closeLeft' | 'closeRight' | 'closeAll' | 'pin' | 'unpin';
  }

  /**
   * I18n namespace
   *
   * Locales type
   */
  namespace I18n {
    type RouteKey = import('@elegant-router/types').RouteKey;

    type LangType = 'en-US' | 'zh-CN';

    type LangOption = {
      label: string;
      key: LangType;
    };

    type I18nRouteKey = Exclude<RouteKey, 'root' | 'not-found'>;

    type FormMsg = {
      required: string;
      invalid: string;
    };

    type Schema = {
      system: {
        title: string;
        updateTitle: string;
        updateContent: string;
        updateConfirm: string;
        updateCancel: string;
      };
      common: {
        action: string;
        add: string;
        addSuccess: string;
        backToHome: string;
        batchDelete: string;
        cancel: string;
        close: string;
        check: string;
        selectAll: string;
        expandColumn: string;
        columnSetting: string;
        config: string;
        confirm: string;
        save: string;
        delete: string;
        deleteSuccess: string;
        confirmDelete: string;
        edit: string;
        warning: string;
        error: string;
        index: string;
        keywordSearch: string;
        logout: string;
        logoutConfirm: string;
        lookForward: string;
        modify: string;
        modifySuccess: string;
        noData: string;
        operate: string;
        pleaseCheckValue: string;
        refresh: string;
        reset: string;
        search: string;
        switch: string;
        tip: string;
        trigger: string;
        update: string;
        updateSuccess: string;
        userCenter: string;
        yesOrNo: {
          yes: string;
          no: string;
        };
      };
      request: {
        logout: string;
        logoutMsg: string;
        logoutWithModal: string;
        logoutWithModalMsg: string;
        refreshToken: string;
        tokenExpired: string;
      };
      theme: {
        themeDrawerTitle: string;
        tabs: {
          appearance: string;
          layout: string;
          general: string;
          preset: string;
        };
        appearance: {
          themeSchema: { title: string } & Record<UnionKey.ThemeScheme, string>;
          grayscale: string;
          colourWeakness: string;
          themeColor: {
            title: string;
            followPrimary: string;
          } & Record<Theme.ThemeColorKey, string>;
          recommendColor: string;
          recommendColorDesc: string;
          themeRadius: {
            title: string;
          };
          preset: {
            title: string;
            apply: string;
            applySuccess: string;
            [key: string]:
              | {
                  name: string;
                  desc: string;
                }
              | string;
          };
        };
        layout: {
          layoutMode: { title: string } & Record<UnionKey.ThemeLayoutMode, string> & {
              [K in `${UnionKey.ThemeLayoutMode}_detail`]: string;
            };
          tab: {
            title: string;
            visible: string;
            cache: string;
            cacheTip: string;
            height: string;
            mode: { title: string } & Record<UnionKey.ThemeTabMode, string>;
            closeByMiddleClick: string;
            closeByMiddleClickTip: string;
          };
          header: {
            title: string;
            height: string;
            breadcrumb: {
              visible: string;
              showIcon: string;
            };
          };
          sider: {
            title: string;
            inverted: string;
            width: string;
            collapsedWidth: string;
            mixWidth: string;
            mixCollapsedWidth: string;
            mixChildMenuWidth: string;
            autoSelectFirstMenu: string;
            autoSelectFirstMenuTip: string;
          };
          footer: {
            title: string;
            visible: string;
            fixed: string;
            height: string;
            right: string;
          };
          content: {
            title: string;
            scrollMode: { title: string; tip: string } & Record<UnionKey.ThemeScrollMode, string>;
            page: {
              animate: string;
              mode: { title: string } & Record<UnionKey.ThemePageAnimateMode, string>;
            };
            fixedHeaderAndTab: string;
          };
        };
        general: {
          title: string;
          watermark: {
            title: string;
            visible: string;
            text: string;
            enableUserName: string;
            enableTime: string;
            timeFormat: string;
          };
          multilingual: {
            title: string;
            visible: string;
          };
          globalSearch: {
            title: string;
            visible: string;
          };
        };
        configOperation: {
          copyConfig: string;
          copySuccessMsg: string;
          resetConfig: string;
          resetSuccessMsg: string;
        };
      };
      route: Record<I18nRouteKey, string>;
      page: {
        login: {
          common: {
            loginOrRegister: string;
            userNamePlaceholder: string;
            phonePlaceholder: string;
            codePlaceholder: string;
            passwordPlaceholder: string;
            confirmPasswordPlaceholder: string;
            codeLogin: string;
            confirm: string;
            back: string;
            validateSuccess: string;
            loginSuccess: string;
            welcomeBack: string;
          };
          pwdLogin: {
            title: string;
            rememberMe: string;
            forgetPassword: string;
            register: string;
            otherAccountLogin: string;
            otherLoginMode: string;
            superAdmin: string;
            admin: string;
            user: string;
          };
          codeLogin: {
            title: string;
            getCode: string;
            reGetCode: string;
            sendCodeSuccess: string;
            imageCodePlaceholder: string;
          };
          register: {
            title: string;
            agreement: string;
            protocol: string;
            policy: string;
          };
          forceChangePwd: {
            title: string;
            hint: string;
            passwordPlaceholder: string;
            submit: string;
            logout: string;
            success: string;
          };
          resetPwd: {
            title: string;
            emailPlaceholder: string;
            sendOtp: string;
            otpSent: string;
            otpPlaceholder: string;
            verify: string;
            resend: string;
            successTitle: string;
            successDesc: string;
            backToLogin: string;
            sendFailed: string;
            otpInvalid: string;
            resetFailed: string;
          };
          bindWeChat: {
            title: string;
          };
        };
        about: {
          title: string;
          introduction: string;
          projectInfo: {
            title: string;
            version: string;
            latestBuildTime: string;
            githubLink: string;
            previewLink: string;
          };
          prdDep: string;
          devDep: string;
        };
        home: {
          branchDesc: string;
          greeting: string;
          weatherDesc: string;
          projectCount: string;
          todo: string;
          message: string;
          downloadCount: string;
          registerCount: string;
          schedule: string;
          study: string;
          work: string;
          rest: string;
          entertainment: string;
          visitCount: string;
          turnover: string;
          dealCount: string;
          projectNews: {
            title: string;
            moreNews: string;
            desc1: string;
            desc2: string;
            desc3: string;
            desc4: string;
            desc5: string;
          };
          creativity: string;
        };
        function: {
          tab: {
            tabOperate: {
              title: string;
              addTab: string;
              addTabDesc: string;
              closeTab: string;
              closeCurrentTab: string;
              closeAboutTab: string;
              addMultiTab: string;
              addMultiTabDesc1: string;
              addMultiTabDesc2: string;
            };
            tabTitle: {
              title: string;
              changeTitle: string;
              change: string;
              resetTitle: string;
              reset: string;
            };
          };
          multiTab: {
            routeParam: string;
            backTab: string;
          };
          toggleAuth: {
            toggleAccount: string;
            authHook: string;
            superAdminVisible: string;
            adminVisible: string;
            adminOrUserVisible: string;
          };
          request: {
            repeatedErrorOccurOnce: string;
            repeatedError: string;
            repeatedErrorMsg1: string;
            repeatedErrorMsg2: string;
          };
        };
        alova: {
          scenes: {
            captchaSend: string;
            autoRequest: string;
            visibilityRequestTips: string;
            pollingRequestTips: string;
            networkRequestTips: string;
            refreshTime: string;
            startRequest: string;
            stopRequest: string;
            requestCrossComponent: string;
            triggerAllRequest: string;
          };
        };
        projectManage: {
          failedBug: {
            bugList: string;
            pendingAnalysisList: string;
            hasAnalysis: string;
            bugId: string;
            bugTitle: string;
            bugCurrentStatus: string;
            bugCreateTime: string;
            bugLastResolver: string;
            bugQa: string;
            review: string;
            projectId: string;
            testFailDate: string;
            bugReviewStatus: string;
            reviewStatus: {
              reviewed: string;
              notReviewed: string;
            };
            comment: {
              title: string;
              addComment: string;
              seqNo: string;
              commentDate: string;
              commentedBy: string;
              failureReasonCategory: string;
              failureReason: string;
              isCausedByFixing: string;
              reasonRequired: string;
              suggestion: string;
              category: {
                '1': string;
                '12': string;
                '2': string;
                '3': string;
                '4': string;
                '5': string;
                '6': string;
                '7': string;
                '8': string;
                '9': string;
                '10': string;
                '11': string;
              };
            };
          };
          bugDashboard: {
            title: string;
            bannerLead: string;
            bannerText: string;
            overview: string;
            overviewHint: string;
            advice: string;
            kpiActive: string;
            kpiOpen: string;
            kpiToday: string;
            kpiTodayHint: string;
            kpiHigh: string;
            kpiHighHint: string;
            kpiOverdue: string;
            kpiOverdueHint: string;
            kpiAvg: string;
            kpiAvgHint: string;
            kpiAvgEmpty: string;
            kpiReopen: string;
            kpiReopenEmpty: string;
            trend: string;
            trendCaption: string;
            cumNew: string;
            cumRes: string;
            backlog: string;
            dailyNet: string;
            distribution: string;
            bySeverity: string;
            byStatus: string;
            byModule: string;
            owners: string;
            ownersCaption: string;
            owner: string;
            role: string;
            open: string;
            overdue: string;
            avgAge: string;
            reopened: string;
            aging: string;
            agingCaption: string;
            list: string;
            listCaption: string;
            copy: string;
            copied: string;
            copyFail: string;
            reset: string;
            project: string;
            projectPlaceholder: string;
            module: string;
            severity: string;
            assignee: string;
            dateRange: string;
            allModules: string;
            allAssignees: string;
            sort: string;
            connect: string;
            connectStep1Title: string;
            connectStep1: string;
            connectStep2Title: string;
            connectStep2: string;
            connectStep3Title: string;
            connectStep3: string;
          };
          projectPlan: {
            title: string;
            common: {
              cancel: string;
              save: string;
              delete: string;
              edit: string;
              confirm: string;
              confirmDelete: string;
              done: string;
              retry: string;
              filterBar: string;
              collapse: string;
              expand: string;
            };
            view: { table: string; gantt: string; kanban: string };
            zoom: { day: string; week: string; month: string; quarter: string; year: string };
            filter: { project: string; plan: string; milestone: string; owner: string; all: string };
            metric: {
              milestones: string;
              tasks: string;
              done: string;
              est: string;
              actual: string;
              variance: string;
              overdue: string;
            };
            toggle: { strictDependency: string; strictAdminOnly: string };
            baseline: {
              select: string;
              none: string;
              overlay: string;
              save: string;
              namePlaceholder: string;
              saved: string;
            };
            action: {
              addPlan: string;
              renamePlan: string;
              deletePlan: string;
              addMilestone: string;
              addTask: string;
              export: string;
              fullscreen: string;
              exitFullscreen: string;
            };
            override: {
              title: string;
              reason: string;
              confirm: string;
              hint: string;
              actionText: string;
              success: string;
            };
            log: { title: string; empty: string; overrideTag: string };
            worklog: {
              title: string;
              add: string;
              date: string;
              hours: string;
              note: string;
              empty: string;
              saved: string;
              deleteConfirm: string;
            };
            compare: {
              title: string;
              titleSuffix: string;
              kind: string;
              code: string;
              name: string;
              bStart: string;
              cStart: string;
              dStart: string;
              bEnd: string;
              cEnd: string;
              dEnd: string;
              bEst: string;
              cEst: string;
              dEst: string;
              actual: string;
              new: string;
              removed: string;
              changed: string;
              same: string;
              summary: string;
              dayUnit: string;
            };
            status: {
              wait: string;
              doing: string;
              pause: string;
              done: string;
              closed: string;
              cancel: string;
            };
            msStatus: { pending: string; active: string; achieved: string; delayed: string };
            refStatus: { allDone: string; allCancel: string; partial: string; notStarted: string };
            empty: {
              noProject: string;
              noPlan: string;
              pickPlan: string;
              noMembers: string;
              noMilestone: string;
              noTask: string;
              noMatch: string;
            };
            rule: {
              badFlow: string;
              depBlocked: string;
              linkedProgress: string;
              linkedStatus: string;
              formIncomplete: string;
              deleteTaskHint: string;
            };
            table: {
              item: string;
              milestone: string;
              owner: string;
              start: string;
              end: string;
              hours: string;
              progress: string;
              status: string;
              priority: string;
              preds: string;
              overdue: string;
              actions: string;
            };
            ms: { dueDate: string; deleteConfirm: string; deleteCascade: string };
            plan: { deleteConfirm: string; namePlaceholder: string };
            sheet: { tasks: string; gantt: string; compare: string; days: string; progress: string };
            gantt: { today: string; hint: string; baselineHint: string };
            overdue: { yes: string };
            err: {
              generic: string;
              loadFail: string;
              E7001: string;
              E7002: string;
              E7003: string;
              E7004: string;
              E7101: string;
              E7102: string;
              E7103: string;
              E7104: string;
              E7105: string;
              E7106: string;
              E7201: string;
              E7202: string;
            };
            export: {
              noData: string;
              success: string;
              fail: string;
              date: string;
              filterLabel: string;
              zoomLabel: string;
              tooManyColumns: string;
            };
            form: {
              name: string;
              nameRequired: string;
              milestone: string;
              owner: string;
              dates: string;
              estHours: string;
              progress: string;
              status: string;
              preds: string;
              priority: string;
            };
          };
          projectMember: {
            title: string;
            backToDist: string;
            jumpedTitle: string;
            jumpedDesc: string;
            project: string;
            projectPlaceholder: string;
            postName: string;
            postNamePlaceholder: string;
            postNameOption: string;
            noProjects: string;
            goDeptProject: string;
            loadFail: string;
            retry: string;
            summary: string;
            tabMembers: string;
            tabStats: string;
            stats: {
              tableTitle: string;
              expandAll: string;
              collapseAll: string;
              colName: string;
              colHeadcount: string;
              colAttached: string;
              colDelta: string;
              colRatio: string;
              colFte: string;
              colAvg: string;
              groupTag: string;
              totalTag: string;
              unassignedRow: string;
              totalRow: string;
              investedRow: string;
              full: string;
              lack: string;
              over: string;
              note: string;
              empty: string;
              donutTitle: string;
              byGroup: string;
              byPost: string;
              donutCenterLabel: string;
              donutEmpty: string;
              donutNote: string;
              valueText: string;
              otherGroups: string;
            };
            tree: {
              title: string;
              addGroup: string;
              addPost: string;
              edit: string;
              delete: string;
              moveUp: string;
              moveDown: string;
              noPost: string;
              hint: string;
              over: string;
              groupSummary: string;
              headcountLabel: string;
            };
            empty: {
              noGroup: string;
              copySource: string;
              copyStructure: string;
            };
            member: {
              pickFirst: string;
              allPosts: string;
              postNameTitle: string;
              postNameSummary: string;
              emptyPostName: string;
              summary: string;
              summaryOver: string;
              groupSummary: string;
              add: string;
              remove: string;
              readonly: string;
              colMember: string;
              colTeam: string;
              colInvest: string;
              colGroup: string;
              colPost: string;
              colAction: string;
              emptyPost: string;
              emptyGroup: string;
            };
            unassigned: {
              title: string;
              hint: string;
              attach: string;
              pickPostFirst: string;
              allAttached: string;
            };
            modal: {
              groupAddTitle: string;
              groupEditTitle: string;
              groupName: string;
              groupNamePlaceholder: string;
              postAddTitle: string;
              postEditTitle: string;
              postName: string;
              postNamePlaceholder: string;
              headcount: string;
              headcountPlaceholder: string;
              deleteGroupTitle: string;
              deleteGroupWithPosts: string;
              deleteGroupNoPosts: string;
              deletePostTitle: string;
              deletePostEmpty: string;
              blockedTitle: string;
              blockedGroup: string;
              blockedPost: string;
              blockedOk: string;
              removeTitle: string;
              removeContent: string;
              removeConfirm: string;
              add: {
                title: string;
                searchPlaceholder: string;
                colMember: string;
                colTeam: string;
                colInvest: string;
                colCurrent: string;
                currentPostNone: string;
                currentPostMove: string;
                addNote: string;
                addMoveNote: string;
                addOver: string;
                addOverNote: string;
                addNone: string;
                confirmAdd: string;
              };
            };
            dist: {
              attached: string;
              openMember: string;
              zeroConfirmTitle: string;
              zeroConfirmBody: string;
              zeroConfirmNote: string;
              zeroConfirmButton: string;
              removedMembers: string;
            };
            errors: {
              E7421: string;
              E7422: string;
              E7423: string;
              E7424: string;
              E7425: string;
              E7426: string;
              E7427: string;
              E7428: string;
              E3008: string;
              E7002: string;
            };
          };
        };
        scheduleManage: {
          schedulerJob: {
            jobName: string;
            scriptName: string;
            description: string;
            period: string;
            periodType: string;
            periodInterval: string;
            logLevel: string;
            periodUnit: {
              second: string;
              minute: string;
              hour: string;
              day: string;
              week: string;
              month: string;
              quarter: string;
              year: string;
            };
            firstRun: string;
            firstRunDate: string;
            firstRunTime: string;
            lastRun: string;
            lastRunStatus: string;
            createBy: string;
            createTime: string;
            updateBy: string;
            updateTime: string;
            detail: string;
            addJob: string;
            editJob: string;
            deleteConfirm: string;
            enabled: string;
            enabledOn: string;
            enabledOff: string;
            running: string;
            runningTrue: string;
            runningFalse: string;
            start: string;
            stop: string;
            runLog: string;
            triggerType: string;
            triggerManual: string;
            triggerScheduled: string;
            logStatus: string;
            statusSuccess: string;
            statusFailed: string;
            statusNone: string;
            startTime: string;
            endTime: string;
            output: string;
            download: string;
            noLogFileTip: string;
            totalLines: string;
            scrollUpTip: string;
            loadEarlier: string;
            pollingTip: string;
            loadingMore: string;
            frequency: string;
          };
          scriptManage: {
            scriptName: string;
            scriptPath: string;
            scriptPathPlaceholder: string;
            uploadScript: string;
            selectFile: string;
            uploadTip: string;
            description: string;
            paramCount: string;
            params: string;
            paramRequired: string;
            paramName: string;
            paramDescription: string;
            paramType: string;
            optional: string;
            defaultValue: string;
            createBy: string;
            createTime: string;
            updateBy: string;
            updateTime: string;
            detail: string;
            addScript: string;
            editScript: string;
            deleteConfirm: string;
            mandatory: string;
          };
        };
        deptSkill: {
          common: {
            dept: string;
            deptPlaceholder: string;
            avatar: string;
            position: string;
            positionPlaceholder: string;
            keywordPlaceholder: string;
            status: string;
            statusEnable: string;
            statusDisable: string;
            empNo: string;
            empName: string;
            hireDate: string;
            email: string;
            phone: string;
            remark: string;
            updateTime: string;
            category: string;
            categoryPlaceholder: string;
            skillName: string;
            skillNamePlaceholder: string;
            description: string;
            sort: string;
            level: string;
            certified: string;
            certName: string;
            employeeCount: string;
            deptCount: string;
            skillCount: string;
            avgLevel: string;
          };
          dashboard: {
            headcount: string;
            coverageRate: string;
            toImproveCount: string;
            heatmap: string;
            heatmapTip: string;
            heatmapEmployeeCol: string;
            level1: string;
            level2: string;
            level3: string;
            level4: string;
            level5: string;
            heatmapTipLevel: string;
            heatmapTipNone: string;
            heatmapEmpty: string;
            radar: string;
            topSkills: string;
            distribution: string;
            gaps: string;
            expertInfo: string;
            needTraining: string;
            suggestTraining: string;
            export: string;
            exportSuccess: string;
            unevaluated: string;
            masteredPeople: string;
          };
          maintain: {
            employeeList: string;
            addEmployee: string;
            editEmployee: string;
            deleteEmployeeTip: string;
            avatar: {
              upload: string;
              change: string;
              remove: string;
              removeConfirm: string;
              pending: string;
              defaultHint: string;
              formatHint: string;
              viewLarge: string;
              errType: string;
              errOversize: string;
              errTooSmall: string;
              errUnreadable: string;
              savedAvatarUpdated: string;
              savedAvatarRemoved: string;
              savedProfile: string;
              avatarFailed: string;
              cropTitle: string;
              shape: string;
              shapeCircle: string;
              shapeSquare: string;
              reset: string;
              cropLoading: string;
            };
            infoCard: string;
            deptPath: string;
            skillTable: string;
            addSkill: string;
            addSkillTitle: string;
            addSkillPlaceholder: string;
            addSkillEmpty: string;
            remove: string;
            unsaved: string;
            saveTip: string;
            leaveConfirm: string;
            radar: string;
            radarSelf: string;
            radarDept: string;
            radarTarget: string;
            selectTip: string;
          };
          library: {
            categories: string;
            skills: string;
            addCategory: string;
            editCategory: string;
            categoryName: string;
            addSkill: string;
            editSkill: string;
            deleteCategoryTip: string;
            deleteSkillTip: string;
          };
          compare: {
            filterTitle: string;
            summary: string;
            targetLevel: string;
            headcount: string;
            noData: string;
          };
          department: {
            deptName: string;
            deptNamePlaceholder: string;
            parentDept: string;
            parentTop: string;
            employeeCount: string;
            addTop: string;
            addChild: string;
            deleteTip: string;
            searchPlaceholder: string;
          };
          setting: {
            card: string;
            targetLevel: string;
            expertLevel: string;
            gapAlertMinExperts: string;
            masteredLevel: string;
            updateBy: string;
            updateTime: string;
          };
        };
        deptProjectDist: {
          title: string;
          readonlyTip: string;
          statTotal: string;
          statOver: string;
          statUnder: string;
          statUnassigned: string;
          statUntouched: string;
          selectedCells: string;
          team: string;
          teamPlaceholder: string;
          member: string;
          memberPlaceholder: string;
          project: string;
          projectPlaceholder: string;
          onlyIssue: string;
          hideEmptyProjects: string;
          edit: string;
          exitEdit: string;
          fillValuePlaceholder: string;
          fillSelection: string;
          clearSelection: string;
          fillDown: string;
          noRowAbove: string;
          copyAbove: string;
          undo: string;
          redo: string;
          discardChanges: string;
          discardConfirm: string;
          save: string;
          saved: string;
          exportExcel: string;
          exportSavedTip: string;
          changeLog: string;
          changeLogNote: string;
          filterByMember: string;
          colTime: string;
          colActor: string;
          colBatch: string;
          colOld: string;
          colNew: string;
          colSource: string;
          sourceEdit: string;
          sourceInit: string;
          sourceEmpDelete: string;
          unsavedCells: string;
          savedNow: string;
          sheetName: string;
          totalRow: string;
          participants: string;
          legend: string;
          continueEdit: string;
          saveBlockedTitle: string;
          saveBlockedBody: string;
          blockNote: string;
          exitEditTitle: string;
          leaveConfirmTitle: string;
          leaveConfirm: string;
          saveAndLeave: string;
          discardAndLeave: string;
          invalidInput: string;
          emptyNoMember: string;
          emptyNoProject: string;
          goProject: string;
          changedTip: string;
          projectDist: string;
          totalWorkload: string;
          projectCount: string;
          over100: string;
          under100: string;
          unassigned: string;
          total: string;
          category: string;
          err: {
            E7401: string;
            E7402: string;
            E7403: string;
            E7411: string;
            E7412: string;
            E7413: string;
            E7414: string;
          };
        };
        deptProject: {
          title: string;
          intro: string;
          readonly: string;
          searchPlaceholder: string;
          colSort: string;
          colName: string;
          colType: string;
          typeNormal: string;
          typeCategory: string;
          colStatus: string;
          statusEnable: string;
          statusDisable: string;
          allocCount: string;
          colRemark: string;
          moveUp: string;
          moveDown: string;
          add: string;
          disable: string;
          enable: string;
          unassignedTip: string;
          disableBlocked: string;
          deleteBlocked: string;
          deleteConfirm: string;
          sortSaved: string;
          unassignedTypeFixed: string;
          form: {
            name: string;
            namePlaceholder: string;
            nameSelectPlaceholder: string;
            alreadyAdded: string;
            type: string;
            remark: string;
            remarkPlaceholder: string;
          };
          nameDuplicated: string;
        };

        proNaive: {
          form: {
            basic: {
              title: string;
              appName: string;
              appStatus: string;
              createTime: string;
              responseDate: string;
              specificationInfo: string;
              specificate: string;
              specificationName: string;
              specificationValue: string;
              specificationColorRed: string;
              specificationColorOrange: string;
              addSpecificateItem: string;
              fillValue: string;
              reset: string;
              submit: string;
              add: string;
              delete: string;
              color: string;
              normal: string;
              anomaly: string;
            };
            query: {
              title1: string;
              title2: string;
              appName: string;
              appStatus: string;
              createTime: string;
              responseDate: string;
              endDate: string;
              field: string;
            };
            step: {
              title: string;
              step1: {
                title: string;
                field: string;
                nextStep: string;
              };
              step2: {
                title: string;
                field: string;
                prevStep: string;
                submit: string;
              };
            };
          };
          table: {
            remote: {
              filterCondition: string;
              name: string;
              createTime: string;
              responseTime: string;
              title: string;
              replicableText: string;
              tags: string;
              dateFormatting: string;
              image: string;
            };
            rowEdit: {
              title: string;
              reset: string;
              submit: string;
              edit: string;
              delete: string;
              save: string;
              task: string;
              score: string;
              time: string;
              name: string;
              action: string;
            };
          };
        };
        messageNotify: {
          mailTemplate: {
            sceneList: string;
            addScene: string;
            searchScene: string;
            filterAll: string;
            filterEnabled: string;
            filterDisabled: string;
            filterUnconfigured: string;
            statusEnabled: string;
            statusDisabled: string;
            statusUnconfigured: string;
            enabled: string;
            preview: string;
            subject: string;
            subjectPlaceholder: string;
            body: string;
            variables: string;
            addVariable: string;
            colVariable: string;
            colKey: string;
            colDesc: string;
            editRow: string;
            deleteVarConfirm: string;
            sceneName: string;
            sceneCode: string;
            sceneRequired: string;
            emptyScene: string;
          };
        };
        userCenter: {
          editProfile: string;
          changePassword: string;
          basicInfo: string;
          accountSecurity: string;
          loginPassword: string;
          loginPasswordHint: string;
          userName: string;
          userNameHint: string;
          pmsUserId: string;
          pmsUserIdHint: string;
          pmsUserIdHintShort: string;
          nickName: string;
          userGender: string;
          userPhone: string;
          userEmail: string;
          userRole: string;
          userRoleHint: string;
          userStatus: string;
          profileSaved: string;
          loadFailed: string;
          reload: string;
          form: {
            nickName: string;
            userPhone: string;
            userEmail: string;
          };
          avatar: {
            upload: string;
            change: string;
            remove: string;
            formatHint: string;
            errType: string;
            errOversize: string;
            errTooSmall: string;
            errUnreadable: string;
            avatarFailed: string;
          };
          password: {
            hint: string;
            current: string;
            currentRequired: string;
            currentPlaceholder: string;
            next: string;
            nextPlaceholder: string;
            confirm: string;
            confirmPlaceholder: string;
            ruleHint: string;
            show: string;
            hide: string;
            submit: string;
            success: string;
          };
        };
        releaseApply: {
          title: string;
          subtitle: string;
          viewSplit: string;
          viewTable: string;
          searchPlaceholder: string;
          filter: string;
          create: string;
          statusAll: string;
          allStatus: string;
          allEnv: string;
          allTypes: string;
          empty: string;
          clearFilters: string;
          selectHint: string;
          paginationTotal: string;
          colReqNo: string;
          colProject: string;
          colEnv: string;
          colTypes: string;
          colStatus: string;
          colApplicant: string;
          colDate: string;
          colNode: string;
          colUpdated: string;
          colSop: string;
          colRef: string;
          colReqIds: string;
          colBugIds: string;
          colActions: string;
          actionDetail: string;
          actionApprove: string;
          actionEdit: string;
          actionModify: string;
          actionDeliverables: string;
          actionSubmit: string;
          actionDownloadPkg: string;
          actionMail: string;
          actionStart: string;
          actionReject: string;
          confirmDelete: string;
          confirmStart: string;
          confirmReject: string;
          confirmCancel: string;
          rejectTitle: string;
          cancelTitle: string;
          rejectHint: string;
          cancelHint: string;
          rejectPlaceholder: string;
          cancelPlaceholder: string;
          nodeUnsubmitted: string;
          nodeRejectedAt: string;
          timeJustNow: string;
          timeMinutes: string;
          timeHours: string;
          timeDays: string;
          msgSelectProject: string;
          msgDownloadFail: string;
          msgStarted: string;
          msgRejectRequired: string;
          msgRejected: string;
          msgCancelled: string;
          msgDeleted: string;
        };

        manage: {
          mailConfig: {
            title: string;
            subtitle: string;
            toolbarDesc: string;
            statusConfiguredOn: string;
            statusConfiguredOff: string;
            statusUnconfigured: string;
            statusDirty: string;
            startConfig: string;
            enableLabel: string;
            notFilled: string;
            reload: string;
            cancelPassword: string;
            nopermHint: string;
            unconfiguredHint: string;
            invalidHint: string;
            testTo: string;
            testSending: string;
            send: string;
            discardTitle: string;
            discardHint: string;
            keepEditing: string;
            discard: string;
            hints: {
              port: string;
              encrypt: string;
              account: string;
              password: string;
              senderEmail: string;
            };
            groups: {
              notify: string;
              notifyHint: string;
              server: string;
              account: string;
              sender: string;
            };
            fields: {
              smtpHost: string;
              smtpPort: string;
              encryptMode: string;
              account: string;
              password: string;
              senderEmail: string;
              senderName: string;
            };
            placeholders: {
              smtpHost: string;
              password: string;
              testTo: string;
              account: string;
              senderEmail: string;
              senderName: string;
            };
            rules: {
              hostRequired: string;
              hostInvalid: string;
              portRequired: string;
              portInvalid: string;
              encryptRequired: string;
              accountRequired: string;
              senderRequired: string;
              emailInvalid: string;
              passwordRequired: string;
            };
            passwordSet: string;
            passwordUnset: string;
            passwordEncryptedHint: string;
            changePassword: string;
            encryptNone: string;
            enabled: string;
            disabled: string;
            enabledOn: string;
            enabledOff: string;
            testSend: string;
            testHint: string;
            testSuccess: string;
            testFailed: string;
            saveSuccess: string;
            loadFailed: string;
            footerNote: string;
            updatedAt: string;
          };
          onlineUpdate: {
            title: string;
            overview: {
              title: string;
              frontTarget: string;
              distKind: string;
              frontVersion: string;
              staticService: string;
              backDir: string;
              backCommit: string;
              omsService: string;
              updaterUnit: string;
              running: string;
              restarting: string;
              notRunning: string;
              notConfigured: string;
              standby: string;
            };
            mutex: {
              idleTitle: string;
              idleBody: string;
              busyTitle: string;
              busyBody: string;
              typeFrontend: string;
              typeBackend: string;
            };
            layoutError: string;
            front: {
              title: string;
              sourceFolder: string;
              sourceZip: string;
              dropHint: string;
              ignoreMap: string;
              rejectReserved: string;
              processing: string;
              compress: string;
              compressProgress: string;
              compressDone: string;
              compressSkip: string;
              sha256: string;
              hashing: string;
              hashDone: string;
              hashWait: string;
              upload: string;
              chunkOk: string;
              chunkRetry: string;
              uploadDone: string;
              uploadWait: string;
              uploadPaused: string;
              speed: string;
              retryCount: string;
              resume: string;
              precheckColItem: string;
              precheckColResult: string;
              precheckColNote: string;
              precheckMagic: string;
              precheckSha: string;
              precheckIndex: string;
              precheckReserved: string;
              precheckDisk: string;
              precheckLayout: string;
              publish: string;
              publishing: string;
              reselect: string;
              progressTitle: string;
              statusLabel: string;
              okTitle: string;
              okBody: string;
              rollbackTitle: string;
              rollbackBody: string;
              failTitle: string;
            };
            frontPrecheck: {
              magic: string;
              sha: string;
              index: string;
              reserved: string;
              disk: string;
              layout: string;
            };
            back: {
              title: string;
              colIndex: string;
              colKind: string;
              colCmd: string;
              optFetchFirst: string;
              optKeepLocalConfig: string;
              optAutoRollback: string;
              optFetchHint: string;
              recheck: string;
              precheckColItem: string;
              precheckColResult: string;
              precheckColNote: string;
              precheckRepo: string;
              precheckCopy: string;
              precheckUnit: string;
              precheckVersion: string;
              precheckRepoScript: string;
              precheckParentWritable: string;
              precheckCreds: string;
              precheckPip: string;
              precheckDirty: string;
              precheckAhead: string;
              precheckDiskLock: string;
              rootCmdsHint: string;
              copyCmds: string;
              copied: string;
              errE6108: string;
              run: string;
              running: string;
              progressTitle: string;
              okTitle: string;
              okBody: string;
              okBoot: string;
              syncOk: string;
              syncSkip: string;
              syncFail: string;
              rbTitle: string;
              rbBeforeRestart: string;
              rbAfterRestart: string;
              noSync: string;
              failTitle: string;
              failBody: string;
              rbFailTitle: string;
              rbFailBody: string;
              stalledTitle: string;
              stalledBody: string;
            };
            confirm: {
              title: string;
              password: string;
              cancel: string;
              frontBody: string;
              frontOk: string;
              backBody: string;
              backOk: string;
              rollbackFrontBody: string;
              rollbackOk: string;
              rollbackBackBody: string;
            };
            history: {
              title: string;
              tabFront: string;
              tabBack: string;
              colVersion: string;
              colLocation: string;
              colTime: string;
              colOperator: string;
              colResult: string;
              colCurrent: string;
              colCommit: string;
              colSubject: string;
              currentMark: string;
              viewLog: string;
              rollbackFrontRow: string;
              rollbackFrontPrev: string;
              rollbackBack: string;
              hint: string;
              originalTarget: string;
            };
            audit: {
              title: string;
              colTime: string;
              colAction: string;
              colTarget: string;
              colResult: string;
              colOperator: string;
              colIp: string;
              actionFrontendPublish: string;
              actionFrontendRollback: string;
              actionBackendRun: string;
              actionBackendRollback: string;
              actionBootstrap: string;
              actionSync: string;
              hint: string;
            };
            risk: {
              title: string;
              colScene: string;
              colAsIs: string;
              colHow: string;
            };
            phase: {
              idle: string;
              queued: string;
              running: string;
              restarting: string;
              probing: string;
              success: string;
              rollingBack: string;
              rolledBack: string;
              rollbackFailed: string;
              failed: string;
              stalled: string;
            };
            step: {
              wait: string;
              process: string;
              finish: string;
              error: string;
              skip: string;
            };
            tag: {
              fixed: string;
              suggested: string;
              rollback: string;
            };
            poll: {
              restarting: string;
              timeout: string;
            };
            log: {
              copy: string;
              download: string;
              filter: string;
              truncated: string;
            };
            empty: {
              noAuth: string;
              noHistory: string;
              noAudit: string;
              noRollback: string;
              loadFail: string;
              retry: string;
            };
            error: {
              E6001: string;
              E6002: string;
              E6003: string;
              E6101: string;
              E6102: string;
              E6103: string;
              E6104: string;
              E6105: string;
              E6106: string;
              E6107: string;
              E6108: string;
              E6109: string;
              E6201: string;
              E6202: string;
              E6203: string;
              E6204: string;
              E6205: string;
              E6206: string;
              E6301: string;
              E6302: string;
              E6303: string;
              E6401: string;
              E6402: string;
            };
          };
          common: {
            status: {
              enable: string;
              disable: string;
            };
          };
          role: {
            title: string;
            roleName: string;
            roleCode: string;
            roleStatus: string;
            roleDesc: string;
            form: {
              roleName: string;
              roleCode: string;
              roleStatus: string;
              roleDesc: string;
            };
            addRole: string;
            editRole: string;
            menuAuth: string;
            buttonAuth: string;
            superRoleReadonlyTip: string;
          };
          user: {
            title: string;
            userName: string;
            userGender: string;
            nickName: string;
            userPhone: string;
            userEmail: string;
            userStatus: string;
            userRole: string;
            userPassword: string;
            confirmPassword: string;
            passwordInit: {
              label: string;
              manual: string;
              email: string;
              emailHint: string;
              emailRequired: string;
              firstLoginHint: string;
            };
            form: {
              userName: string;
              userGender: string;
              nickName: string;
              userPhone: string;
              userEmail: string;
              userStatus: string;
              userRole: string;
              userPassword: string;
              confirmPassword: string;
            };
            addUser: string;
            editUser: string;
            gender: {
              male: string;
              female: string;
            };
            reset: {
              action: string;
              modeLabel: string;
              manual: string;
              email: string;
              newPassword: string;
              confirmPassword: string;
              manualSuccess: string;
              submitManual: string;
              firstLoginHint: string;
              confirmTitle: string;
              confirmContent: string;
              confirmOk: string;
              success: string;
              emailMissing: string;
              emailMissingTitle: string;
              emailMissingHint: string;
              saveAndReset: string;
              emailInvalid: string;
            };
          };
          menu: {
            home: string;
            title: string;
            id: string;
            parentId: string;
            menuType: string;
            menuName: string;
            routeName: string;
            routePath: string;
            pathParam: string;
            layout: string;
            page: string;
            i18nKey: string;
            icon: string;
            localIcon: string;
            iconTypeTitle: string;
            order: string;
            constant: string;
            keepAlive: string;
            href: string;
            hideInMenu: string;
            activeMenu: string;
            multiTab: string;
            fixedIndexInTab: string;
            query: string;
            button: string;
            buttonCode: string;
            buttonDesc: string;
            menuStatus: string;
            form: {
              home: string;
              menuType: string;
              menuName: string;
              routeName: string;
              routePath: string;
              pathParam: string;
              layout: string;
              page: string;
              i18nKey: string;
              icon: string;
              localIcon: string;
              order: string;
              keepAlive: string;
              href: string;
              hideInMenu: string;
              activeMenu: string;
              multiTab: string;
              fixedInTab: string;
              fixedIndexInTab: string;
              queryKey: string;
              queryValue: string;
              button: string;
              buttonCode: string;
              buttonDesc: string;
              menuStatus: string;
            };
            addMenu: string;
            editMenu: string;
            addChildMenu: string;
            type: {
              directory: string;
              menu: string;
            };
            iconType: {
              iconify: string;
              local: string;
            };
          };
        };
      };
      form: {
        required: string;
        userName: FormMsg;
        phone: FormMsg;
        pwd: FormMsg;
        confirmPwd: FormMsg;
        code: FormMsg;
        email: FormMsg;
      };
      dropdown: Record<Global.DropdownKey, string>;
      icon: {
        themeConfig: string;
        themeSchema: string;
        lang: string;
        fullscreen: string;
        fullscreenExit: string;
        reload: string;
        collapse: string;
        expand: string;
        pin: string;
        unpin: string;
      };
      datatable: {
        itemCount: string;
        fixed: {
          left: string;
          right: string;
          unFixed: string;
        };
      };
    };

    type GetI18nKey<T extends Record<string, unknown>, K extends keyof T = keyof T> = K extends string
      ? T[K] extends Record<string, unknown>
        ? `${K}.${GetI18nKey<T[K]>}`
        : K
      : never;

    type I18nKey = GetI18nKey<Schema>;

    type TranslateOptions<Locales extends string> = import('vue-i18n').TranslateOptions<Locales>;

    interface $T {
      (key: I18nKey): string;
      (key: I18nKey, plural: number, options?: TranslateOptions<LangType>): string;
      (key: I18nKey, defaultMsg: string, options?: TranslateOptions<I18nKey>): string;
      (key: I18nKey, list: unknown[], options?: TranslateOptions<I18nKey>): string;
      (key: I18nKey, list: unknown[], plural: number): string;
      (key: I18nKey, list: unknown[], defaultMsg: string): string;
      (key: I18nKey, named: Record<string, unknown>, options?: TranslateOptions<LangType>): string;
      (key: I18nKey, named: Record<string, unknown>, plural: number): string;
      (key: I18nKey, named: Record<string, unknown>, defaultMsg: string): string;
    }
  }

  /** Service namespace */
  namespace Service {
    /** Other baseURL key */
    type OtherBaseURLKey = 'demo' | 'mock';

    interface ServiceConfigItem {
      /** The backend service base url */
      baseURL: string;
      /** The proxy pattern of the backend service base url */
      proxyPattern: string;
    }

    interface OtherServiceConfigItem extends ServiceConfigItem {
      key: OtherBaseURLKey;
    }

    /** The backend service config */
    interface ServiceConfig extends ServiceConfigItem {
      /** Other backend service config */
      other: OtherServiceConfigItem[];
    }

    interface SimpleServiceConfig extends Pick<ServiceConfigItem, 'baseURL'> {
      other: Record<OtherBaseURLKey, string>;
    }

    /** The backend service response data */
    type Response<T = unknown> = {
      /** The backend service response code */
      code: string;
      /** The backend service response message */
      msg: string;
      /** The backend service response data */
      data: T;
    };

    /** The demo backend service response data */
    type DemoResponse<T = unknown> = {
      /** The backend service response code */
      status: string;
      /** The backend service response message */
      message: string;
      /** The backend service response data */
      result: T;
    };
  }
}
