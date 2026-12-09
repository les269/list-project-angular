// 掃描 src/assets/i18n/*.json，依檔名產生可選語系清單（瀏覽器無法列出 assets 目錄，故於建置前產生）
const fs = require('fs');
const path = require('path');

const i18nDir = path.join(__dirname, '../src/assets/i18n');
const outputFile = path.join(
  __dirname,
  '../src/app/core/model/i18n-languages.generated.ts'
);

const languages = fs
  .readdirSync(i18nDir)
  .filter(file => file.endsWith('.json'))
  .map(file => path.basename(file, '.json'))
  .sort();

const content = `// 此檔由 scripts/generate-i18n-languages.js 依 src/assets/i18n/*.json 自動產生，請勿手動修改
export const I18N_LANGUAGES: readonly string[] = [
${languages.map(lang => `  '${lang}',`).join('\n')}
];
`;

// 內容未變時不重寫，避免觸發 dev server 重新編譯
const current = fs.existsSync(outputFile)
  ? fs.readFileSync(outputFile, 'utf8')
  : '';
if (current !== content) {
  fs.writeFileSync(outputFile, content);
  console.log(`i18n languages: ${languages.join(', ')}`);
}
