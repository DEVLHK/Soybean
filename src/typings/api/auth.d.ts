declare namespace Api {
  namespace Auth {
    interface LoginToken {
      token: string;
      refreshToken: string;
      mustChangePassword?: boolean;
    }

    interface UserInfo {
      userId: string;
      userName: string;
      roles: string[];
      buttons: string[];
      mustChangePassword?: boolean;
      /** saved top-bar current project */
      currentProject?: string | null;
    }

    interface UserProfile {
      userId: string;
      userName: string;
      pmsUserId?: string | null;
      nickName?: string | null;
      userGender?: Api.SystemManage.UserGender | null;
      userPhone?: string | null;
      userEmail?: string | null;
      avatarUrl?: string | null;
      status: Api.Common.EnableStatus;
      roles: string[];
      roleNames: string[];
    }

    interface UpdateProfileParams {
      nickName?: string | null;
      userGender?: Api.SystemManage.UserGender | null | '';
      userPhone?: string | null;
      userEmail?: string | null;
    }

    interface ChangePasswordParams {
      currentPassword: string;
      password: string;
      confirmPassword: string;
    }

    interface MyAvatarResult {
      userId: number;
      avatarUrl?: string | null;
      avatarVer: number;
    }
  }
}
