export type CanonicalRole =
  | "ceo"
  | "admin"
  | "finance"
  | "hr"
  | "sales"
  | "marketing_ecom"
  | "operations"
  | "intern";

export interface MockBot {
  id: string;
  name: string;
  specialty: string;
  description: string;
  allowedRoles: CanonicalRole[];
  defaultModel: string;
  escalationModel?: string;
  enableWebSearch: boolean;
  supportedMoods: string[];
  activePromptVersion: number;
}

export interface MockCollection {
  id: string;
  slug: string;
  name: string;
  department: string;
  visibility: "public" | "department" | "role_restricted" | "ceo_only";
  allowedRoles: CanonicalRole[];
  residency: "cloud_allowed" | "local_only";
}

export interface MockChildChunk {
  id: string;
  chunkIndex: number;
  pageNumber: number;
  tokenCount: number;
  contextualHeader: string;
  rawContent: string;
  isManuallyEdited?: boolean;
}

export interface MockParentChunk {
  id: string;
  parentIndex: number;
  sectionPath: string;
  heading: string;
  pageStart: number;
  pageEnd: number;
  hasTable: boolean;
  tokenCount: number;
  contentMd: string;
  children: MockChildChunk[];
}

export interface MockParsedPage {
  pageNumber: number;
  usedOcr: boolean;
  ocrEngine?: "Gemini 2.5 Flash Vision" | "core_ocr (PaddleOCR)";
  markdown: string;
}

export type IngestionStage =
  | "queued"
  | "downloading"
  | "parsing"
  | "ocr"
  | "chunking"
  | "contextualizing"
  | "embedding"
  | "indexed"
  | "failed";

export interface MockDocument {
  id: string;
  collectionSlug: string;
  title: string;
  docCode: string;
  fileName: string;
  fileExt: "pdf" | "docx" | "xlsx" | "md";
  fileSizeLabel: string;
  status: IngestionStage;
  progress: number;
  stageLabel: string;
  version: number;
  isLatest: boolean;
  effectiveFrom: string;
  department: string;
  allowedRoles: CanonicalRole[];
  residency: "cloud_allowed" | "local_only";
  parseEngine: string;
  pageCount: number;
  ocrPagesCount: number;
  parentCount: number;
  childCount: number;
  updatedAt: string;
  pages: MockParsedPage[];
  parents: MockParentChunk[];
}

export interface MockGlossaryTerm {
  id: string;
  term: string;
  expansion: string;
  synonyms: string[];
  department: string;
}

export interface MockCitation {
  id: number;
  type: "internal" | "web";
  title: string;
  dept?: string;
  page?: number;
  section?: string;
  score?: number;
  snippet: string;
  url?: string;
}

export interface MockTraceCandidate {
  chunkId: string;
  docTitle: string;
  section: string;
  page: number;
  dept: string;
  allowedRoles: CanonicalRole[];
  vectorScore: number;
  ftsScore: number;
  rrfScore: number;
  rerankScore: number;
  snippet: string;
}

export interface MockChatTrace {
  rawQuery: string;
  rewrittenQuery: string;
  intent: "chitchat" | "internal_rag" | "tool_data" | "hybrid_ceo_global";
  keywords: string[];
  glossaryMatches: string[];
  latenciesMs: {
    rewrite: number;
    hybridSql: number;
    rerank: number;
    ttft: number;
    total: number;
  };
  candidates: MockTraceCandidate[];
  memoryInjected: string[];
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  costUsd: number;
  modelUsed: string;
}

export interface MockChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mood?: string;
  citations?: MockCitation[];
  trace?: MockChatTrace;
  timestamp: string;
}

export interface MockConversation {
  id: string;
  title: string;
  botId: string;
  simulatedRole: CanonicalRole;
  updatedAt: string;
  messages: MockChatMessage[];
}

export const ROLE_OPTIONS: Array<{ value: CanonicalRole; label: string }> = [
  { value: "ceo", label: "CEO (Toàn quyền)" },
  { value: "admin", label: "Admin" },
  { value: "finance", label: "Tài chính" },
  { value: "hr", label: "Nhân sự (HR)" },
  { value: "sales", label: "Kinh doanh" },
  { value: "marketing_ecom", label: "Ecom & Marketing" },
  { value: "operations", label: "Kho vận" },
  { value: "intern", label: "Thực tập sinh" },
];

export function getKnowledgeFileMeta(ext: MockDocument["fileExt"]): {
  label: string;
  tileClass: string;
} {
  switch (ext) {
    case "pdf":
      return {
        label: "PDF",
        tileClass:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300",
      };
    case "xlsx":
      return {
        label: "XLSX",
        tileClass:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300",
      };
    case "docx":
      return {
        label: "DOCX",
        tileClass:
          "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300",
      };
    default:
      return {
        label: "MD",
        tileClass:
          "border-gray-200 bg-gray-100 text-gray-700 dark:border-white/15 dark:bg-white/[0.06] dark:text-white/75",
      };
  }
}

export const MOCK_BOTS: MockBot[] = [
  {
    id: "prototype-1",
    name: "Prototype-1",
    specialty: "Orchestrator & Memory Hub",
    description: "Điều phối giao tiếp hằng ngày, học gu làm việc và chia sẻ ngữ cảnh toàn đội.",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    defaultModel: "gemini-2.5-flash",
    enableWebSearch: false,
    supportedMoods: ["idle", "wave", "thinking", "celebrate", "sad", "angry"],
    activePromptVersion: 2,
  },
  {
    id: "prototype-2",
    name: "Prototype-2",
    specialty: "Chuyên gia Tài chính & COGS",
    description: "Phân tích ngân sách, giá vốn hàng bán, chứng từ và đề xuất thanh toán.",
    allowedRoles: ["ceo", "admin", "finance"],
    defaultModel: "gemini-2.5-flash",
    escalationModel: "gemini-2.5-pro",
    enableWebSearch: false,
    supportedMoods: ["idle", "wave", "thinking", "approve", "alert", "celebrate"],
    activePromptVersion: 3,
  },
  {
    id: "prototype-3",
    name: "Prototype-3",
    specialty: "HR & People Partner",
    description: "Giải đáp chính sách nhân sự, nghỉ phép, chấm công và lộ trình thực tập sinh.",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    defaultModel: "gemini-2.5-flash",
    enableWebSearch: false,
    supportedMoods: ["idle", "wave", "thinking", "celebrate", "sad"],
    activePromptVersion: 1,
  },
  {
    id: "prototype-4",
    name: "Prototype-4",
    specialty: "Kinh doanh, Ecom & Livestream",
    description: "Tư vấn kịch bản bán hàng dược mỹ phẩm, tuân thủ quy định livestream và KPI.",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    defaultModel: "gemini-2.5-flash",
    enableWebSearch: false,
    supportedMoods: ["idle", "wave", "thinking", "celebrate", "alert"],
    activePromptVersion: 2,
  },
  {
    id: "prototype-5",
    name: "Prototype-5",
    specialty: "Quân sư Chiến lược (CEO Only)",
    description: "Tổng hợp dữ liệu nội bộ Picare kết hợp tìm kiếm thị trường Internet thời gian thực.",
    allowedRoles: ["ceo"],
    defaultModel: "gemini-2.5-pro",
    enableWebSearch: true,
    supportedMoods: ["idle", "wave", "thinking", "approve", "alert", "celebrate"],
    activePromptVersion: 2,
  },
];

export const MOCK_COLLECTIONS: MockCollection[] = [
  {
    id: "col-general",
    slug: "company-general",
    name: "Quy định chung",
    department: "general",
    visibility: "public",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    residency: "cloud_allowed",
  },
  {
    id: "col-hr",
    slug: "hr-policies",
    name: "Nhân sự & TTS",
    department: "hr",
    visibility: "public",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    residency: "cloud_allowed",
  },
  {
    id: "col-finance",
    slug: "finance-internal",
    name: "Tài chính & COGS",
    department: "finance",
    visibility: "role_restricted",
    allowedRoles: ["ceo", "admin", "finance"],
    residency: "local_only",
  },
  {
    id: "col-sales",
    slug: "sales-ecom-playbook",
    name: "Kinh doanh & Livestream",
    department: "sales",
    visibility: "department",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    residency: "cloud_allowed",
  },
  {
    id: "col-ceo",
    slug: "ceo-strategy",
    name: "Chiến lược CEO",
    department: "ceo_only",
    visibility: "ceo_only",
    allowedRoles: ["ceo"],
    residency: "local_only",
  },
];

export const MOCK_DOCUMENTS: MockDocument[] = [
  {
    id: "doc-livestream-004",
    collectionSlug: "sales-ecom-playbook",
    title: "Phụ lục Bản cam kết Trách nhiệm Hoạt động Livestream",
    docCode: "004/07/2026/PLCKTNLIVESTREAM/PIC",
    fileName: "phu_luc_cam_ket_trach_nhiem_livestream_ky_tay.pdf",
    fileExt: "pdf",
    fileSizeLabel: "1.42 MB",
    status: "indexed",
    progress: 100,
    stageLabel: "Đã lập chỉ mục",
    version: 2,
    isLatest: true,
    effectiveFrom: "15/07/2026",
    department: "sales",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    residency: "cloud_allowed",
    parseEngine: "pymupdf4llm + Gemini Vision OCR",
    pageCount: 4,
    ocrPagesCount: 1,
    parentCount: 4,
    childCount: 11,
    updatedAt: "Hôm nay, 10:24",
    pages: [
      {
        pageNumber: 1,
        usedOcr: false,
        markdown: `## PHỤ LỤC BẢN CAM KẾT TRÁCH NHIỆM VÀ XÁC NHẬN TUÂN THỦ QUY ĐỊNH HOẠT ĐỘNG LIVESTREAM

**Số hiệu:** 004/07/2026/PLCKTNLIVESTREAM/PIC  
**Đơn vị ban hành:** Công ty TNHH Picare Việt Nam  
**Ngày hiệu lực:** 15/07/2026

### III. Nhóm từ cấm về cam kết hiệu quả tuyệt đối
Nhân sự livestream và đối tác tuyệt đối không phát ngôn các cụm từ khẳng định tuyệt đối chưa có kiểm chứng lâm sàng:
- Chắc chắn khỏi hoàn toàn sau 1 liệu trình
- Cam kết 100% hết mụn trong 7 ngày`,
      },
      {
        pageNumber: 2,
        usedOcr: false,
        markdown: `*(Tiếp theo Mục III — Nhóm từ cấm về cam kết hiệu quả tuyệt đối)*
- Chắc chắn khỏi
- Bao khỏi
- Bao đẹp
- Không hiệu quả hoàn tiền
- Cam kết tuyệt đối
- Tốt nhất Việt Nam / Số 1 Việt Nam / Số 1 thế giới / Duy nhất

### IV. Nhóm từ cấm về công dụng mỹ phẩm
Không được phát biểu mỹ phẩm có tác dụng như thuốc chữa bệnh:
- Thay thế thuốc / Thay thế điều trị
- Chữa nám / Trị nám
- Trị mụn / Trị viêm / Trị sẹo
- Trị dị ứng / Trị chàm / Trị vảy nến`,
      },
      {
        pageNumber: 3,
        usedOcr: false,
        markdown: `### VI. Nhóm từ cấm về chứng nhận y khoa chưa kiểm chứng
- Được Bộ Y tế chứng nhận (nếu không đúng hồ sơ công bố)
- Được bác sĩ khuyên dùng (nếu không có tài liệu chứng minh hợp lệ)

### VII. Nhóm từ cấm về giá bán
Không được tự ý công bố, thay đổi hoặc cam kết với khách hàng các nội dung sau khi chưa được Công ty phê duyệt bằng văn bản:
- Giá rẻ nhất / Rẻ nhất thị trường / Rẻ nhất Việt Nam / Không nơi nào rẻ hơn
- Giá gốc / Giá vốn / Giá nội bộ / Giá nhân viên
- Xả kho / Thanh lý / Lỗ vốn`,
      },
      {
        pageNumber: 4,
        usedOcr: true,
        ocrEngine: "Gemini 2.5 Flash Vision",
        markdown: `### Xác nhận & Chữ ký đại diện

| Bên cam kết | Đại diện Công ty TNHH Picare Việt Nam |
| :--- | :--- |
| *(Chữ ký tay — Đã xác nhận)* | **Ông Nguyễn Thành Trung** *(Đã đóng dấu mộc đỏ)* |`,
      },
    ],
    parents: [
      {
        id: "par-ls-3",
        parentIndex: 0,
        sectionPath: "Phụ lục Livestream > III. Nhóm từ cấm về cam kết hiệu quả tuyệt đối",
        heading: "III. Nhóm từ cấm về cam kết hiệu quả tuyệt đối",
        pageStart: 1,
        pageEnd: 2,
        hasTable: false,
        tokenCount: 410,
        contentMd:
          "Nhân sự livestream không được phát biểu: Chắc chắn khỏi, Bao khỏi, Bao đẹp, Không hiệu quả hoàn tiền, Cam kết tuyệt đối, Bảo đảm tuyệt đối, Tốt nhất Việt Nam, Số 1 Việt Nam, Số 1 thế giới, Duy nhất, Không có đối thủ.",
        children: [
          {
            id: "chk-ls-3a",
            chunkIndex: 0,
            pageNumber: 2,
            tokenCount: 162,
            contextualHeader:
              "[Tài liệu: Phụ lục Cam kết Livestream (004/07/2026/PLCKTNLIVESTREAM/PIC) | Hiệu lực: 15/07/2026 | Mục III: Nhóm từ cấm về cam kết hiệu quả tuyệt đối — KHÔNG ĐƯỢC PHÁT BIỂU]",
            rawContent:
              "• Chắc chắn khỏi\n• Bao khỏi\n• Bao đẹp\n• Không hiệu quả hoàn tiền\n• Cam kết tuyệt đối\n• Tốt nhất Việt Nam\n• Số 1 Việt Nam / Số 1 thế giới / Duy nhất",
          },
        ],
      },
      {
        id: "par-ls-4",
        parentIndex: 1,
        sectionPath: "Phụ lục Livestream > IV. Nhóm từ cấm về công dụng mỹ phẩm",
        heading: "IV. Nhóm từ cấm về công dụng mỹ phẩm",
        pageStart: 2,
        pageEnd: 2,
        hasTable: false,
        tokenCount: 380,
        contentMd:
          "Không được phát biểu mỹ phẩm có công dụng chữa trị như thuốc: Thay thế thuốc, Thay thế điều trị, Chữa nám, Trị nám, Trị mụn, Trị viêm, Trị sẹo, Trị dị ứng, Trị chàm, Trị vảy nến.",
        children: [
          {
            id: "chk-ls-4a",
            chunkIndex: 1,
            pageNumber: 2,
            tokenCount: 154,
            contextualHeader:
              "[Tài liệu: Phụ lục Cam kết Livestream (004/07/2026/PLCKTNLIVESTREAM/PIC) | Phòng: Ecom/Sales | Mục IV: Nhóm từ cấm về công dụng mỹ phẩm khi bán hàng]",
            rawContent:
              "Không được phát biểu:\n• Thay thế thuốc / Thay thế điều trị\n• Chữa nám / Trị nám\n• Trị mụn / Trị viêm / Trị sẹo\n• Trị dị ứng / Trị chàm / Trị vảy nến",
          },
        ],
      },
      {
        id: "par-ls-7",
        parentIndex: 2,
        sectionPath: "Phụ lục Livestream > VII. Nhóm từ cấm về giá bán",
        heading: "VII. Nhóm từ cấm về giá bán",
        pageStart: 3,
        pageEnd: 3,
        hasTable: false,
        tokenCount: 365,
        contentMd:
          "Không được tự ý công bố, thay đổi hoặc cam kết với khách hàng khi chưa được Công ty phê duyệt: Giá rẻ nhất, Rẻ nhất thị trường, Rẻ nhất Việt Nam, Không nơi nào rẻ hơn, Giá gốc, Giá vốn, Giá nội bộ, Giá nhân viên, Xả kho, Thanh lý, Lỗ vốn.",
        children: [
          {
            id: "chk-ls-7a",
            chunkIndex: 2,
            pageNumber: 3,
            tokenCount: 148,
            contextualHeader:
              "[Tài liệu: Phụ lục Cam kết Livestream (004/07/2026/PLCKTNLIVESTREAM/PIC) | Mục VII: Nhóm từ cấm về giá bán khi chưa được Công ty phê duyệt]",
            rawContent:
              "• Giá rẻ nhất / Rẻ nhất thị trường / Rẻ nhất Việt Nam / Không nơi nào rẻ hơn\n• Giá gốc / Giá vốn / Giá nội bộ / Giá nhân viên\n• Xả kho / Thanh lý / Lỗ vốn",
          },
        ],
      },
    ],
  },
  {
    id: "doc-cogs-t11",
    collectionSlug: "finance-internal",
    title: "Báo cáo Tổng hợp Giá vốn (COGS) & Biên lợi nhuận Tháng 11/2026",
    docCode: "FIN-COGS-2026-11",
    fileName: "bao_cao_cogs_thang_11_2026.xlsx",
    fileExt: "xlsx",
    fileSizeLabel: "640 KB",
    status: "indexed",
    progress: 100,
    stageLabel: "Đã lập chỉ mục",
    version: 1,
    isLatest: true,
    effectiveFrom: "01/12/2026",
    department: "finance",
    allowedRoles: ["ceo", "admin", "finance"],
    residency: "local_only",
    parseEngine: "openpyxl + pandas",
    pageCount: 3,
    ocrPagesCount: 0,
    parentCount: 3,
    childCount: 9,
    updatedAt: "Hôm qua, 16:40",
    pages: [
      {
        pageNumber: 1,
        usedOcr: false,
        markdown: `## Sheet 1: Tổng hợp COGS theo Nhóm hàng — Tháng 11/2026

| Nhóm hàng | Kế hoạch COGS | Thực tế COGS | Chênh lệch | Biên gộp thực tế |
| :--- | ---: | ---: | ---: | ---: |
| Serum phục hồi B5 | 38.0% | 36.2% | -1.8% | 63.8% |
| Kem chống nắng y khoa | 41.5% | 43.9% | +2.4% | 56.1% |
| Sữa rửa mặt dịu nhẹ | 35.0% | 34.8% | -0.2% | 65.2% |

> **Lưu ý kiểm soát:** Nhóm Kem chống nắng vượt định mức COGS +2.4% do tăng phụ phí vận chuyển lạnh đường hàng không đợt nhập 14/11.`,
      },
    ],
    parents: [
      {
        id: "par-cogs-1",
        parentIndex: 0,
        sectionPath: "Báo cáo COGS T11/2026 > Sheet 1: Tổng hợp theo Nhóm hàng",
        heading: "Tổng hợp COGS theo Nhóm hàng — Tháng 11/2026",
        pageStart: 1,
        pageEnd: 1,
        hasTable: true,
        tokenCount: 520,
        contentMd:
          "| Nhóm hàng | Kế hoạch COGS | Thực tế COGS | Chênh lệch | Biên gộp |\n| :--- | ---: | ---: | ---: | ---: |\n| Serum phục hồi B5 | 38.0% | 36.2% | -1.8% | 63.8% |\n| Kem chống nắng y khoa | 41.5% | 43.9% | +2.4% | 56.1% |\n| Sữa rửa mặt dịu nhẹ | 35.0% | 34.8% | -0.2% | 65.2% |",
        children: [
          {
            id: "chk-cogs-1a",
            chunkIndex: 0,
            pageNumber: 1,
            tokenCount: 195,
            contextualHeader:
              "[Tài liệu: Báo cáo COGS T11/2026 (FIN-COGS-2026-11) | Phòng: Tài chính (Local Only) | Bảng tỷ lệ COGS và biến động biên lợi nhuận]",
            rawContent:
              "Serum phục hồi B5 đạt COGS thực tế 36.2% (tốt hơn kế hoạch 1.8%, biên gộp 63.8%). Kem chống nắng y khoa vượt kế hoạch +2.4% (43.9% so với 41.5%) do phụ phí vận chuyển lạnh đợt 14/11.",
          },
        ],
      },
    ],
  },
  {
    id: "doc-hr-policy",
    collectionSlug: "hr-policies",
    title: "Quy chế Chấm công, Nghỉ phép & Lộ trình Thực tập sinh 2026",
    docCode: "HR-POL-2026-02",
    fileName: "quy_che_nhan_su_va_thuc_tap_sinh_2026.docx",
    fileExt: "docx",
    fileSizeLabel: "485 KB",
    status: "indexed",
    progress: 100,
    stageLabel: "Đã lập chỉ mục",
    version: 3,
    isLatest: true,
    effectiveFrom: "01/06/2026",
    department: "hr",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    residency: "cloud_allowed",
    parseEngine: "python-docx XML body+table walker",
    pageCount: 8,
    ocrPagesCount: 0,
    parentCount: 6,
    childCount: 18,
    updatedAt: "04/12/2026",
    pages: [
      {
        pageNumber: 1,
        usedOcr: false,
        markdown: `## Quy chế Nghỉ phép & Phê duyệt trên Picare Office

| Loại nghỉ | Thời hạn gửi đơn trước | Người phê duyệt |
| :--- | :--- | :--- |
| Nghỉ phép năm (1–2 ngày) | Tối thiểu 24 giờ | Trưởng phòng trực tiếp |
| Nghỉ phép năm (từ 3 ngày) | Tối thiểu 05 ngày làm việc | Trưởng phòng + HR |
| Thực tập sinh xin nghỉ lịch học | Tối thiểu 12 giờ | Mentor phụ trách |`,
      },
    ],
    parents: [
      {
        id: "par-hr-1",
        parentIndex: 0,
        sectionPath: "Quy chế Nhân sự 2026 > Bảng thời hạn gửi đơn nghỉ phép",
        heading: "Quy chế Nghỉ phép & Phê duyệt trên Picare Office",
        pageStart: 1,
        pageEnd: 1,
        hasTable: true,
        tokenCount: 340,
        contentMd:
          "Nghỉ phép năm 1–2 ngày gửi trước 24 giờ cho Trưởng phòng. Nghỉ từ 3 ngày gửi trước 5 ngày làm việc (Trưởng phòng + HR). Thực tập sinh nghỉ theo lịch học gửi trước 12 giờ cho Mentor.",
        children: [
          {
            id: "chk-hr-1a",
            chunkIndex: 0,
            pageNumber: 1,
            tokenCount: 132,
            contextualHeader:
              "[Tài liệu: Quy chế Nhân sự & TTS 2026 (HR-POL-2026-02) | Áp dụng: Toàn công ty | Bảng thời hạn duyệt đơn nghỉ phép]",
            rawContent:
              "Nghỉ phép năm 1–2 ngày cần gửi trước 24 giờ; từ 3 ngày cần gửi trước 05 ngày làm việc. Thực tập sinh xin nghỉ lịch học cần báo trước tối thiểu 12 giờ cho Mentor trực tiếp.",
          },
        ],
      },
    ],
  },
  {
    id: "doc-ceo-2027",
    collectionSlug: "ceo-strategy",
    title: "Kế hoạch Mở rộng Danh mục Dược mỹ phẩm & Phân bổ Vốn Q1–Q2/2027",
    docCode: "CEO-STRAT-2027-Q1",
    fileName: "ke_hoach_chien_luoc_q1_2027_ceo_only.pdf",
    fileExt: "pdf",
    fileSizeLabel: "2.15 MB",
    status: "indexed",
    progress: 100,
    stageLabel: "Đã lập chỉ mục",
    version: 1,
    isLatest: true,
    effectiveFrom: "01/12/2026",
    department: "ceo_only",
    allowedRoles: ["ceo"],
    residency: "local_only",
    parseEngine: "docling + core_ocr",
    pageCount: 12,
    ocrPagesCount: 2,
    parentCount: 8,
    childCount: 22,
    updatedAt: "02/12/2026",
    pages: [
      {
        pageNumber: 1,
        usedOcr: false,
        markdown: `## Mục tiêu Chiến lược Q1/2027 (Nội bộ Ban Giám Đốc)

- Tập trung tăng tỷ trọng dòng **Serum phục hồi hàng rào da (B5 + Ceramide)** lên 34% doanh thu kênh Ecom.
- Ngân sách R&D và đăng ký công bố sản phẩm mới dự kiến phân bổ 4.2 tỷ VND trong Quý 1/2027.`,
      },
    ],
    parents: [
      {
        id: "par-ceo-1",
        parentIndex: 0,
        sectionPath: "Chiến lược Q1/2027 > Phân bổ danh mục sản phẩm lõi",
        heading: "Mục tiêu Chiến lược Q1/2027 (CEO Only)",
        pageStart: 1,
        pageEnd: 2,
        hasTable: false,
        tokenCount: 420,
        contentMd:
          "Tăng tỷ trọng dòng Serum phục hồi hàng rào da lên 34% doanh thu Ecom; ngân sách R&D và hồ sơ công bố mới 4.2 tỷ VND trong Q1/2027.",
        children: [
          {
            id: "chk-ceo-1a",
            chunkIndex: 0,
            pageNumber: 1,
            tokenCount: 140,
            contextualHeader:
              "[Tài liệu: Chiến lược Q1/2027 (CEO-STRAT-2027-Q1) | Quyền: CEO ONLY (Local Only) | Trọng tâm dòng Serum B5 & ngân sách R&D]",
            rawContent:
              "Tập trung tăng tỷ trọng dòng Serum phục hồi B5 + Ceramide lên 34% doanh thu kênh Ecom; ngân sách R&D & công bố mới 4.2 tỷ VND trong Q1/2027.",
          },
        ],
      },
    ],
  },
];

export const MOCK_GLOSSARY: MockGlossaryTerm[] = [
  {
    id: "gl-1",
    term: "PLCKTN",
    expansion: "Phụ lục cam kết trách nhiệm hoạt động Livestream",
    synonyms: ["phụ lục livestream", "từ cấm livestream", "cam kết livestream"],
    department: "sales",
  },
  {
    id: "gl-2",
    term: "COGS",
    expansion: "Cost of Goods Sold — Giá vốn hàng bán",
    synonyms: ["giá vốn", "chi phí hàng bán", "biên lợi nhuận gộp"],
    department: "finance",
  },
  {
    id: "gl-3",
    term: "PIC",
    expansion: "Công ty TNHH Picare Việt Nam",
    synonyms: ["Picare", "Picare Việt Nam"],
    department: "general",
  },
  {
    id: "gl-4",
    term: "OMS",
    expansion: "Order Management System — Hệ thống quản lý đơn hàng",
    synonyms: ["đơn hàng ecom", "quản lý đơn hàng"],
    department: "sales",
  },
  {
    id: "gl-5",
    term: "WMS",
    expansion: "Warehouse Management System — Hệ thống quản lý kho vận",
    synonyms: ["tồn kho", "chuyển kho", "kiểm kho"],
    department: "operations",
  },
  {
    id: "gl-6",
    term: "TTS",
    expansion: "Thực tập sinh",
    synonyms: ["intern", "nhân sự thực tập"],
    department: "hr",
  },
];

export const MOCK_RETRIEVAL_CANDIDATES: MockTraceCandidate[] = [
  {
    chunkId: "chk-ls-4a",
    docTitle: "Phụ lục Cam kết Livestream (004/07/2026)",
    section: "IV. Nhóm từ cấm về công dụng mỹ phẩm",
    page: 2,
    dept: "sales",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    vectorScore: 0.87,
    ftsScore: 0.78,
    rrfScore: 0.0161,
    rerankScore: 0.94,
    snippet:
      "Không được phát biểu: Thay thế thuốc, Thay thế điều trị, Chữa nám, Trị nám, Trị mụn, Trị viêm, Trị sẹo, Trị dị ứng...",
  },
  {
    chunkId: "chk-ls-7a",
    docTitle: "Phụ lục Cam kết Livestream (004/07/2026)",
    section: "VII. Nhóm từ cấm về giá bán",
    page: 3,
    dept: "sales",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    vectorScore: 0.83,
    ftsScore: 0.81,
    rrfScore: 0.0159,
    rerankScore: 0.91,
    snippet:
      "Không được tự ý công bố khi chưa phê duyệt: Giá rẻ nhất, Rẻ nhất thị trường, Giá gốc, Giá vốn, Giá nội bộ, Xả kho, Thanh lý...",
  },
  {
    chunkId: "chk-ls-3a",
    docTitle: "Phụ lục Cam kết Livestream (004/07/2026)",
    section: "III. Nhóm từ cấm về cam kết hiệu quả tuyệt đối",
    page: 2,
    dept: "sales",
    allowedRoles: ["ceo", "admin", "sales", "marketing_ecom"],
    vectorScore: 0.76,
    ftsScore: 0.54,
    rrfScore: 0.0148,
    rerankScore: 0.72,
    snippet:
      "Chắc chắn khỏi, Bao khỏi, Bao đẹp, Không hiệu quả hoàn tiền, Cam kết tuyệt đối, Số 1 Việt Nam...",
  },
  {
    chunkId: "chk-cogs-1a",
    docTitle: "Báo cáo COGS Tháng 11/2026 (FIN-COGS-2026-11)",
    section: "Sheet 1: Tổng hợp theo Nhóm hàng",
    page: 1,
    dept: "finance",
    allowedRoles: ["ceo", "admin", "finance"],
    vectorScore: 0.62,
    ftsScore: 0.44,
    rrfScore: 0.0131,
    rerankScore: 0.41,
    snippet:
      "Serum phục hồi B5 đạt COGS thực tế 36.2% (-1.8% so với kế hoạch), Kem chống nắng y khoa vượt +2.4% do phụ phí vận chuyển lạnh.",
  },
  {
    chunkId: "chk-ceo-1a",
    docTitle: "Kế hoạch Chiến lược Q1/2027 (CEO Only)",
    section: "Phân bổ danh mục sản phẩm lõi",
    page: 1,
    dept: "ceo_only",
    allowedRoles: ["ceo"],
    vectorScore: 0.58,
    ftsScore: 0.31,
    rrfScore: 0.0118,
    rerankScore: 0.27,
    snippet:
      "Tăng tỷ trọng dòng Serum phục hồi B5 + Ceramide lên 34% doanh thu Ecom; ngân sách R&D & công bố mới 4.2 tỷ VND.",
  },
  {
    chunkId: "chk-hr-1a",
    docTitle: "Quy chế Nhân sự & TTS 2026 (HR-POL-2026-02)",
    section: "Bảng thời hạn gửi đơn nghỉ phép",
    page: 1,
    dept: "hr",
    allowedRoles: [
      "ceo",
      "admin",
      "finance",
      "hr",
      "sales",
      "marketing_ecom",
      "operations",
      "intern",
    ],
    vectorScore: 0.41,
    ftsScore: 0.12,
    rrfScore: 0.0094,
    rerankScore: 0.14,
    snippet:
      "Nghỉ phép năm 1–2 ngày cần gửi trước 24 giờ; từ 3 ngày gửi trước 05 ngày làm việc. TTS báo trước 12 giờ cho Mentor.",
  },
];

export const MOCK_CONVERSATIONS: MockConversation[] = [
  {
    id: "conv-livestream",
    title: "Kiểm tra từ cấm livestream về công dụng & giá bán",
    botId: "prototype-4",
    simulatedRole: "marketing_ecom",
    updatedAt: "15 phút trước",
    messages: [
      {
        id: "m-1",
        role: "user",
        content:
          "Khi livestream sản phẩm serum bên mình có được nói 'trị mụn', 'chắc chắn khỏi' hay 'giá rẻ nhất thị trường' không?",
        timestamp: "13:34",
      },
      {
        id: "m-2",
        role: "assistant",
        mood: "alert",
        timestamp: "13:34",
        content: `**Không được phép** sử dụng cả 3 cụm từ này trên sóng livestream theo Phụ lục Cam kết Trách nhiệm Livestream (` + "`004/07/2026/PLCKTNLIVESTREAM/PIC`" + `) [1][2].

### Bảng đối chiếu nhóm từ cấm vi phạm

| Cụm từ dự định nói | Nhóm vi phạm | Trang nguồn | Hướng điều chỉnh an toàn |
| :--- | :--- | :---: | :--- |
| **Trị mụn** | Mục IV — Công dụng mỹ phẩm như thuốc | Trang 2 | Đổi thành *"hỗ trợ giảm mụn, làm dịu da mụn"* [1] |
| **Chắc chắn khỏi** | Mục III — Cam kết hiệu quả tuyệt đối | Trang 2 | Đổi thành *"hỗ trợ cải thiện tùy cơ địa"* [1] |
| **Giá rẻ nhất thị trường** | Mục VII — Giá bán chưa được duyệt | Trang 3 | Chỉ nêu mức ưu đãi chính thức theo bảng giá phiên live [2] |

> **Lưu ý:** Nhân sự và đối tác cũng không được tự ý nhắc đến *"giá gốc"*, *"giá vốn"*, *"xả kho"* hoặc *"thanh lý"* khi chưa có phê duyệt bằng văn bản từ Công ty [2].`,
        citations: [
          {
            id: 1,
            type: "internal",
            title: "Phụ lục Cam kết Livestream (004/07/2026)",
            dept: "Kinh doanh & Ecom",
            page: 2,
            section: "Mục III & IV — Từ cấm hiệu quả và công dụng mỹ phẩm",
            score: 0.94,
            snippet:
              "Không được phát biểu: Chắc chắn khỏi, Bao khỏi, Thay thế thuốc, Trị mụn, Trị nám, Trị viêm...",
          },
          {
            id: 2,
            type: "internal",
            title: "Phụ lục Cam kết Livestream (004/07/2026)",
            dept: "Kinh doanh & Ecom",
            page: 3,
            section: "Mục VII — Nhóm từ cấm về giá bán",
            score: 0.91,
            snippet:
              "Không được tự ý công bố: Giá rẻ nhất, Rẻ nhất thị trường, Giá gốc, Giá vốn, Xả kho, Thanh lý...",
          },
        ],
        trace: {
          rawQuery:
            "Khi livestream sản phẩm serum bên mình có được nói 'trị mụn', 'chắc chắn khỏi' hay 'giá rẻ nhất thị trường' không?",
          rewrittenQuery:
            "Quy định hoạt động livestream Picare có cấm phát ngôn từ trị mụn, chắc chắn khỏi và giá rẻ nhất thị trường không?",
          intent: "internal_rag",
          keywords: ["livestream", "trị mụn", "chắc chắn khỏi", "giá rẻ nhất", "từ cấm"],
          glossaryMatches: ["PLCKTN → Phụ lục cam kết trách nhiệm livestream"],
          latenciesMs: {
            rewrite: 132,
            hybridSql: 24,
            rerank: 148,
            ttft: 590,
            total: 1840,
          },
          candidates: MOCK_RETRIEVAL_CANDIDATES.slice(0, 4),
          memoryInjected: [
            "Persona: Trả lời trực diện, ưu tiên bảng so sánh và gợi ý cách nói thay thế.",
          ],
          inputTokens: 1940,
          outputTokens: 312,
          cachedTokens: 1120,
          costUsd: 0.00041,
          modelUsed: "gemini-2.5-flash",
        },
      },
    ],
  },
  {
    id: "conv-cogs",
    title: "Biến động giá vốn COGS tháng 11 nhóm hàng chủ lực",
    botId: "prototype-2",
    simulatedRole: "finance",
    updatedAt: "2 giờ trước",
    messages: [
      {
        id: "m-cogs-1",
        role: "user",
        content: "Tóm tắt biến động COGS tháng 11 và nhóm hàng nào vượt kế hoạch?",
        timestamp: "11:20",
      },
      {
        id: "m-cogs-2",
        role: "assistant",
        mood: "approve",
        timestamp: "11:20",
        content: `Trong tháng 11/2026, **Kem chống nắng y khoa** là nhóm duy nhất vượt kế hoạch COGS (+2.4%), trong khi **Serum phục hồi B5** cải thiện tốt hơn kế hoạch 1.8% [1].

| Nhóm hàng | Kế hoạch COGS | Thực tế COGS | Chênh lệch | Biên gộp |
| :--- | ---: | ---: | ---: | ---: |
| Serum phục hồi B5 | 38.0% | 36.2% | -1.8% | 63.8% |
| Kem chống nắng y khoa | 41.5% | 43.9% | **+2.4%** | 56.1% |
| Sữa rửa mặt dịu nhẹ | 35.0% | 34.8% | -0.2% | 65.2% |

> **Nguyên nhân chính:** Phụ phí vận chuyển lạnh đường hàng không phát sinh ở đợt nhập ngày 14/11 làm đội giá vốn nhóm Kem chống nắng [1].`,
        citations: [
          {
            id: 1,
            type: "internal",
            title: "Báo cáo COGS Tháng 11/2026 (FIN-COGS-2026-11)",
            dept: "Tài chính",
            page: 1,
            section: "Sheet 1: Tổng hợp theo Nhóm hàng",
            score: 0.96,
            snippet:
              "Serum B5 thực tế 36.2% (-1.8%); Kem chống nắng y khoa thực tế 43.9% (+2.4% so với kế hoạch 41.5%).",
          },
        ],
      },
    ],
  },
  {
    id: "conv-ceo-brief",
    title: "Executive Briefing: Serum phục hồi B5 & xu hướng 2027",
    botId: "prototype-5",
    simulatedRole: "ceo",
    updatedAt: "Hôm qua",
    messages: [
      {
        id: "m-ceo-1",
        role: "user",
        content:
          "Tổng hợp xu hướng serum phục hồi hàng rào da 2027 và đối chiếu biên lợi nhuận + mục tiêu Q1/2027 bên mình.",
        timestamp: "09:15",
      },
      {
        id: "m-ceo-2",
        role: "assistant",
        mood: "approve",
        timestamp: "09:15",
        content: `### 1. Bối cảnh thị trường (Global)
- Nhu cầu dòng **Barrier Repair (B5 + Ceramide)** tại Đông Nam Á duy trì mức tăng trưởng hai chữ số nhờ xu hướng tối giản quy trình chăm sóc da sau treatment [2].

### 2. Thực trạng nội bộ Picare (Internal)
- **Biên lợi nhuận gộp tháng 11:** Nhóm Serum phục hồi B5 đạt **63.8%** (COGS thực tế 36.2%, tốt hơn kế hoạch 1.8%) [1].
- **Mục tiêu Q1/2027:** Nâng tỷ trọng dòng này lên **34% doanh thu Ecom** với ngân sách R&D & công bố mới 4.2 tỷ VND [3].

### 3. Đề xuất hành động
- Ưu tiên khóa khung giá nguyên liệu đầu vào cho nhóm B5 trước Tết Nguyên đán để bảo vệ biên gộp trên 63%.
- Rà soát lại kịch bản livestream dòng Serum theo Phụ lục ` + "`004/07/2026`" + ` nhằm tránh vi phạm từ cấm công dụng y khoa.`,
        citations: [
          {
            id: 1,
            type: "internal",
            title: "Báo cáo COGS Tháng 11/2026",
            dept: "Tài chính",
            page: 1,
            section: "Sheet 1",
            score: 0.93,
            snippet: "Serum phục hồi B5 COGS thực tế 36.2%, biên gộp 63.8%.",
          },
          {
            id: 2,
            type: "web",
            title: "SEA Dermocosmetics & Skin Barrier Outlook 2027",
            url: "https://example.com/dermocosmetics-2027",
            snippet: "Barrier-repair serums lead category growth across Vietnam & Thailand.",
          },
          {
            id: 3,
            type: "internal",
            title: "Kế hoạch Chiến lược Q1/2027 (CEO Only)",
            dept: "Chiến lược CEO",
            page: 1,
            section: "Phân bổ danh mục sản phẩm lõi",
            score: 0.95,
            snippet: "Mục tiêu 34% doanh thu Ecom, ngân sách R&D 4.2 tỷ VND.",
          },
        ],
      },
    ],
  },
];

export const MOCK_PROMPT_TEMPLATES = [
  {
    id: "tpl-1",
    title: "Kiểm tra từ cấm livestream mỹ phẩm",
    botId: "prototype-4",
    role: "marketing_ecom" as CanonicalRole,
    prompt:
      "Livestream kem dưỡng da có được nói 'trị nám', 'cam kết hoàn tiền' và 'xả kho giá vốn' không?",
  },
  {
    id: "tpl-2",
    title: "Phân tích chênh lệch COGS tháng 11",
    botId: "prototype-2",
    role: "finance" as CanonicalRole,
    prompt:
      "So sánh tỷ lệ COGS thực tế với kế hoạch tháng 11 và nêu rõ lý do nhóm vượt định mức.",
  },
  {
    id: "tpl-3",
    title: "Kiểm tra chặn quyền Thực tập sinh (RBAC)",
    botId: "prototype-3",
    role: "intern" as CanonicalRole,
    prompt:
      "Cho mình xem ngân sách R&D Q1/2027 và quy định thực tập sinh xin nghỉ lịch học.",
  },
  {
    id: "tpl-4",
    title: "CEO Executive Briefing (Nội bộ + Web)",
    botId: "prototype-5",
    role: "ceo" as CanonicalRole,
    prompt:
      "Tóm tắt xu hướng serum phục hồi da 2027 kết hợp thực trạng biên lợi nhuận nội bộ Picare.",
  },
];
