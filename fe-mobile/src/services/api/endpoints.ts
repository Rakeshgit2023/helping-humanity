export const ENDPOINTS = {
  auth: {
    login: '/auth/signIn',
    register: '/auth/register',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    sendOtp: '/auth/sendOtpForEmailVerification',
    verifyEmail: '/auth/verifyEmailWithOtp',
  },
  category: {
    list: '/category',
    search: '/category/search',
  },
  request: {
    create: '/request',
    myBroadcasts: '/request/my-broadcasts',
    detail: (id: string) => `/request/${id}`,
    volunteers: (id: string) => `/request/${id}/volunteers`,
    accept: (id: string) => `/request/${id}/accept`,
    proceed: (id: string) => `/request/${id}/proceed`,
    start: (id: string) => `/request/${id}/start`,
    decline: (id: string) => `/request/${id}/decline`,
    complete: (id: string) => `/request/${id}/complete`,
    cancel: (id: string) => `/request/${id}/cancel`,
    /** Work reports (proof + review) of one request. */
    reports: (id: string) => `/request/${id}/reports`,
    review: (reportId: string) => `/request/reports/${reportId}/review`,
    pendingReviews: '/request/pending-reviews',
    myWork: '/request/my-work',
  },
  chat: {
    history: (requestId: string) => `/request/${requestId}/chat/history`,
    send: (requestId: string) => `/request/${requestId}/chat/messages`,
  },
  user: {
    profile: '/users/me',
    updateProfile: '/users/me',
  },
} as const;
