import { EditMode } from '../../../core/model/global.model';
import { KeyValue } from '../../../core/model/key-value.model';

/** 後端 HostCredentialTO：依 host 保存請求時附帶的 headers 與 cookies */
export interface HostCredential {
  host: string;
  headers: KeyValue[];
  cookies: KeyValue[];
  updatedTime?: string;
}

/** 後端 HostCredentialTestReqTO */
export interface HostCredentialTestRequest {
  url: string;
  headers: KeyValue[];
  cookies: KeyValue[];
}

/** 後端 HostCredentialTestResultTO */
export interface HostCredentialTestResult {
  success: boolean;
  challenged: boolean;
  httpStatus: number | null;
  title: string | null;
  message: string | null;
}

/** 網頁憑證編輯對話框的開啟參數 */
export interface HostCredentialEditData {
  mode: EditMode;
  credential?: HostCredential;
  /** 預填的測試網址，例如 CF 通知中最近一次被擋的 url */
  testUrl?: string;
  /** 從通知開啟時需先測試成功再保存（未成功時詢問是否仍要保存） */
  requireTest?: boolean;
}

/** Cloudflare 驗證需要更新的 header 與 cookie 名稱 */
export const CF_USER_AGENT_HEADER = 'User-Agent';
export const CF_CLEARANCE_COOKIE = 'cf_clearance';
