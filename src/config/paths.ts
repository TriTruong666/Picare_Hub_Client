/**
 * Centralized paths for the application.
 * Using constants helps avoid magic strings and makes it easier to refactor.
 */
export const PATHS = {
  // Public Paths
  HOME: "/",
  TEST: "/test",
  CHANGES: "/changes", // Trang Blog cập nhật hệ thống / release notes
  PAYMENT_REQUEST_GUIDE:
    "/changes/huong-dan-tao-va-ky-duyet-de-nghi-thanh-toan", // Trang hướng dẫn tạo đơn và ký duyệt đề nghị thanh toán
  OFFICE_SETUP_GUIDE: "/changes/huong-dan-thiet-lap-picare-office", // Trang hướng dẫn thiết lập tài khoản Picare Office
  SECURITY_UPDATE_DETAIL: "/changes/nang-cap-dang-nhap", // Trang chi tiết nâng cấp bảo mật Picare Office
  SECURITY_UPDATE_DETAIL_2:
    "/changes/ban-cap-nhat-bao-mat-he-thong-picare-client-031126", // Trang hướng dẫn nâng cấp bảo mật Picare Office
  WMS_EBIZ_OPERATING_MODEL: "/changes/van-hanh-kho-wms-gioi-han-ebiz",
  WAREHOUSE_TRANSFER_GUIDE: "/changes/huong-dan-chuyen-kho",
  OFFICE_CHAT_UPDATE: "/changes/ra-mat-picare-chat-office",
  CHANGE_DETAIL: "/changes/:slug",
  PIMORY: "/pimory", // Trang bộ sưu tập khoảnh khắc Pimory
  BIRTHDATE_SEPTRUNG: "/celebration/birthdate",
  CELEBRATION_BIRTHDATE: "/celebration/birthdate",
  LOGIN: "/login", // Trang dang nhap Hub chung / chon client
  LOGIN_CLIENT: "/login/client", // Form dang nhap cho client cu the
  LOGIN_HUB: "/login", // Da gop vao /login
  CLIENT_OMS: "/client/oms", // Dummy OMS Page test transition
  CLIENT_PRODUCTS_OMS: "/client/oms", // Alias for Picare OMS client product
  CONTRACT_CREATE: "/contracts/create",
  CONTRACT_DETAIL: "/dashboard/contracts/:contractId",
  CONTRACT_EDIT: "/contracts/:contractId/edit",
  CONTRACT_PREVIEW: "/contracts/:contractId/preview",
  PARTNER_SIGN: "/contracts/:contractId/sign-partner",
  QR_PRODUCT_GENERATOR: "/qr-products/generator",
  QR_PRODUCT_PREVIEW: "/qr-products/:productId",
  QR_PRODUCT_EDIT: "/qr-products/:productId/edit",
  CATALOGUE: {
    ROOT: "/catalogue",
    CREATE: "/catalogue/create",
    EDIT: "/catalogue/:catalogueId/edit",
    PUBLIC_GALLERY: "/catalogue/public/gallery",
    PUBLIC_PREVIEW: "/catalogue/public/:catalogueId",
  },

  // Private Paths (Dashboard)
  DASHBOARD: {
    ROOT: "/dashboard",
    SUMMARY: "/dashboard/summary",
    NOTIFICATIONS: "/dashboard/notifications",
    MESSAGES: "/dashboard/messages",
    PROFILE: "/dashboard/profile",
    SETTINGS: {
      ROOT: "/dashboard/settings",
      SECURITY: "/dashboard/settings/security",
      SYSTEM: "/dashboard/settings/system",
    },
    ACCOUNTS: "/dashboard/accounts",
    CONTRACTS: "/dashboard/contracts",
    QR_PRODUCTS: "/dashboard/qr-products",
    STORAGE: "/dashboard/storage",
    HUB_CLIENTS: "/dashboard/hub-clients",
    HUB_CLIENT_CREATE: "/dashboard/hub-clients/create",
    HUB_CLIENT_EDIT: "/dashboard/hub-clients/:clientId/edit",
    LICENSE_CREATE: "/dashboard/licenses/create",
    LICENSE_DETAIL: "/dashboard/licenses/:licenseId",
    LICENSE_EDIT: "/dashboard/licenses/:licenseId/edit",
    LICENSE_LIST: "/dashboard/licenses",
    LICENSE_SUPPORT: "/dashboard/licenses/support",
    AI_PLAYGROUND: {
      ROOT: "/dashboard/ai-playground",
      KNOWLEDGE: "/dashboard/ai-playground/knowledge",
      GLOSSARY: "/dashboard/ai-playground/knowledge/glossary",
      RETRIEVAL_LAB: "/dashboard/ai-playground/retrieval-lab",
      PROMPTS: "/dashboard/ai-playground/prompts",
      MEMORY: "/dashboard/ai-playground/memory",
      EVALS: "/dashboard/ai-playground/evals",
    },
    HELP: "/dashboard/help",
  },
};
