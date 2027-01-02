declare namespace Api {
  /**
   * namespace SystemManage
   *
   * backend api module: "systemManage"
   */
  namespace SystemManage {
    type CommonSearchParams = Pick<Common.PaginatingCommonParams, 'current' | 'size'>;

    /** role */
    type Role = Common.CommonRecord<{
      /** role name */
      roleName: string;
      /** role code */
      roleCode: string;
      /** role description */
      roleDesc: string;
    }>;

    /** role search params */
    type RoleSearchParams = CommonType.RecordNullable<
      Pick<Api.SystemManage.Role, 'roleName' | 'roleCode' | 'status'> & CommonSearchParams
    >;

    /** role list */
    type RoleList = Common.PaginatingQueryRecord<Role>;

    /** all role */
    type AllRole = Pick<Role, 'id' | 'roleName' | 'roleCode'>;

    /**
     * user gender
     *
     * - "1": "male"
     * - "2": "female"
     */
    type UserGender = '1' | '2';

    /** user */
    type User = Common.CommonRecord<{
      /** user name */
      userName: string;
      /** PMS user id (optional) */
      pmsUserId: string | null;
      /** user gender */
      userGender: UserGender | null;
      /** user nick name */
      nickName: string;
      /** user phone */
      userPhone: string;
      /** user email */
      userEmail: string;
      /** avatar url */
      avatarUrl: string | null;
      /** user role code collection */
      userRoles: string[];
    }>;

    /** user search params */
    type UserSearchParams = CommonType.RecordNullable<
      Pick<Api.SystemManage.User, 'userName' | 'userGender' | 'nickName' | 'userPhone' | 'userEmail' | 'status'> &
        CommonSearchParams
    >;

    /** user list */
    type UserList = Common.PaginatingQueryRecord<User>;

    /**
     * menu type
     *
     * - "1": directory
     * - "2": menu
     */
    type MenuType = '1' | '2';

    type MenuButton = {
      /**
       * button code
       *
       * it can be used to control the button permission
       */
      code: string;
      /** button description */
      desc: string;
    };

    /**
     * icon type
     *
     * - "1": iconify icon
     * - "2": local icon
     */
    type IconType = '1' | '2';

    type MenuPropsOfRoute = Pick<
      import('vue-router').RouteMeta,
      | 'i18nKey'
      | 'keepAlive'
      | 'constant'
      | 'order'
      | 'href'
      | 'hideInMenu'
      | 'activeMenu'
      | 'multiTab'
      | 'fixedIndexInTab'
      | 'query'
    >;

    type Menu = Common.CommonRecord<{
      /** parent menu id */
      parentId: number;
      /** menu type */
      menuType: MenuType;
      /** menu name */
      menuName: string;
      /** route name */
      routeName: string;
      /** route path */
      routePath: string;
      /** component */
      component?: string;
      /** iconify icon name or local icon name */
      icon: string;
      /** icon type */
      iconType: IconType;
      /** buttons */
      buttons?: MenuButton[] | null;
      /** children menu */
      children?: Menu[] | null;
    }> &
      MenuPropsOfRoute;

    /** menu list */
    type MenuList = Common.PaginatingQueryRecord<Menu>;

    type MenuTree = {
      id: number;
      label: string;
      pId: number;
      children?: MenuTree[];
    };

    /** password init mode for add user */
    type UserPasswordInitMode = 'manual' | 'email';

    /** user add params */
    type UserAddParams = Pick<
      User,
      'userName' | 'pmsUserId' | 'userGender' | 'nickName' | 'userPhone' | 'userEmail' | 'userRoles' | 'status'
    > & {
      passwordInitMode?: UserPasswordInitMode;
      password?: string;
      confirmPassword?: string;
    };

    /** user add result */
    type UserAddResult = {
      id: number;
    };

    /** user update params */
    type UserUpdateParams = Omit<UserAddParams, 'password' | 'passwordInitMode' | 'confirmPassword'> & Pick<User, 'id'>;

    /** user avatar upload/delete result */
    type UserAvatarResult = {
      userId: number;
      avatarUrl: string | null;
      avatarVer: number;
    };

    /** role add/update params */
    type RoleOperateParams = Pick<Role, 'roleName' | 'roleCode' | 'roleDesc' | 'status'>;

    /** menu add params */
    type MenuAddParams = Omit<Menu, 'id' | 'createBy' | 'createTime' | 'updateBy' | 'updateTime' | 'children'>;

    /** menu update params */
    type MenuUpdateParams = MenuAddParams & Pick<Menu, 'id'>;

    /** role menu auth */
    type RoleMenuAuth = {
      /** home page route name */
      home: string;
      /** checked menu ids */
      menuIds: number[];
    };

    /** role menu auth update params */
    type RoleMenuAuthUpdateParams = RoleMenuAuth & {
      roleId: number;
    };

    /** menu with buttons (role button auth tree source) */
    type RoleButtonMenu = {
      menuId: number;
      menuName: string;
      buttons: MenuButton[];
    };

    /** role button auth */
    type RoleButtonAuth = {
      /** authorized menus which have buttons */
      menus: RoleButtonMenu[];
      /** checked button codes */
      checkedCodes: string[];
    };

    /** role button auth update params */
    type RoleButtonAuthUpdateParams = {
      roleId: number;
      buttonCodes: string[];
    };
  }
}
