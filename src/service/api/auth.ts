import { request } from '../request';

/**
 * Login
 *
 * @param userName User name
 * @param password Password
 */
export function fetchLogin(userName: string, password: string) {
  return request<Api.Auth.LoginToken>({
    url: '/auth/login',
    method: 'post',
    data: {
      userName,
      password
    }
  });
}

/** Get user info */
export function fetchGetUserInfo() {
  return request<Api.Auth.UserInfo>({ url: '/auth/getUserInfo' });
}

/**
 * Refresh token
 *
 * @param refreshToken Refresh token
 */
export function fetchRefreshToken(refreshToken: string) {
  return request<Api.Auth.LoginToken>({
    url: '/auth/refreshToken',
    method: 'post',
    data: {
      refreshToken
    }
  });
}

/**
 * return custom backend error
 *
 * @param code error code
 * @param msg error message
 */
export function fetchCustomBackendError(code: string, msg: string) {
  return request({ url: '/auth/error', params: { code, msg } });
}
/**
 * Forgot password: send one-time code
 */
export function fetchForgotPasswordSendOtp(data: { userName: string; email: string }) {
  return request<{ requestId: string; maskedEmail: string }>({
    url: '/auth/forgotPassword/sendOtp',
    method: 'post',
    data
  });
}

/**
 * Forgot password: verify one-time code
 */
export function fetchForgotPasswordVerifyOtp(data: { requestId: string; otp: string }) {
  return request<{ resetToken: string }>({
    url: '/auth/forgotPassword/verifyOtp',
    method: 'post',
    data
  });
}

/**
 * Forgot password: set new password with reset token
 */
export function fetchForgotPasswordResetPassword(data: {
  resetToken: string;
  password: string;
  confirmPassword: string;
}) {
  return request({
    url: '/auth/forgotPassword/resetPassword',
    method: 'post',
    data
  });
}

export function fetchForceChangePassword(data: { password: string; confirmPassword: string }) {
  return request({
    url: '/auth/forceChangePassword',
    method: 'post',
    data
  });
}

/** Save current user's top-bar project. Failures are handled by caller. */
export function fetchSaveCurrentProject(currentProject: string) {
  return request<{ currentProject: string | null }>({
    url: '/auth/saveCurrentProject',
    method: 'post',
    data: { currentProject },
    headers: { 'X-Silent-Error': '1' }
  });
}

/** Personal center: current user profile */
export function fetchGetProfile() {
  return request<Api.Auth.UserProfile>({ url: '/auth/getProfile' });
}

/** Personal center: update editable profile fields */
export function fetchUpdateProfile(data: Api.Auth.UpdateProfileParams) {
  return request({
    url: '/auth/updateProfile',
    method: 'post',
    data
  });
}

/** Personal center: change password with current password check */
export function fetchChangePassword(data: Api.Auth.ChangePasswordParams) {
  return request({
    url: '/auth/changePassword',
    method: 'post',
    data
  });
}

/** Personal center: upload my avatar */
export function fetchUploadMyAvatar(file: Blob | File) {
  const formData = new FormData();
  formData.append('file', file, 'avatar.webp');
  return request<Api.Auth.MyAvatarResult>({
    url: '/auth/uploadMyAvatar',
    method: 'post',
    data: formData
  });
}

/** Personal center: remove my avatar */
export function fetchDeleteMyAvatar() {
  return request<Api.Auth.MyAvatarResult>({
    url: '/auth/deleteMyAvatar',
    method: 'post',
    data: {}
  });
}
