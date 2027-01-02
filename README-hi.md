<div align="center">

# dsh-lsp-actions

**DeepSeek Harness के लिए संपूर्ण LSP एक्शन सरफेस प्लगइन: 8 रीड/राइट लैंग्वेज सर्वर टूल, निर्धारक मल्टी-प्रोजेक्ट रूटिंग, `lsp-actions/v1` एडिटर प्रोटोकॉल और शून्य-साइड-इफ़ेक्ट PATH प्रोबिंग**

वर्तमान संस्करण `v0.6.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions रीड-ओनली lsp_diagnostics और lsp_symbols टूल कार्ड" width="100%">
  <br><sub>वास्तविक DSH Web UI: रीड-ओनली <code>lsp_diagnostics</code> व <code>lsp_symbols</code> टूल कार्ड (IN/OUT विस्तारित)</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename approveEscalation अनुमोदन कार्ड" width="100%">
      <br><sub><code>lsp_rename</code> का होस्ट <code>approveEscalation</code> अनुमोदन कार्ड (मोड, कारण और Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient और lsp-actions/v1 stdio JSON-RPC ब्रिज" width="100%">
      <br><sub><code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC राउंड-ट्रिप व <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> संगतता: DSH `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` डिफ़ॉल्ट PTC मोड के अनुरूप: 5 रीड-ओनली `lsp_*` टूल पर `isConcurrencySafe` चिह्नित) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · सामुदायिक प्लगइन, DeepSeek से संबद्ध नहीं
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> कुल npm डाउनलोड: **31,366** (2026-08-15 से 2026-12-21, आधिकारिक npm आँकड़े)
<!-- /automd:npm-downloads -->

## समस्या और उद्देश्य

आधिकारिक `ctx.lsp` सीम कोड नेविगेशन संभालता है, लेकिन वास्तविक कोडबेस में सुरक्षित बदलाव के लिए लाइव डायग्नोस्टिक्स, सिंबल सूची, सिग्नेचर हेल्प, इनले हिंट्स, कंप्लीशन तथा अनुमोदन-नियंत्रित फ़ॉर्मेटिंग, रीनेम और कोड एक्शन भी ज़रूरी हैं। `dsh-lsp-actions` बिना टकराव `ctx.lsp` को पूरा करता है (आवश्यक होने पर स्थानीय stdio लैंग्वेज सर्वर फ़ॉलबैक के साथ), फ़्रोज़न `lsp-actions/v1` JSON-RPC एडिटर प्रोटोकॉल (`examples/vscode/` सहित) और `0.6.0` में शून्य-साइड-इफ़ेक्ट `PATH`/`PATHEXT` प्रोबिंग (`src/path-probe.ts`) जोड़ता है।

- **डिफ़ॉल्ट रीड-ओनली, अनुमोदन-नियंत्रित राइट**: डिफ़ॉल्ट रूप से केवल 5 समवर्ती-सुरक्षित रीड-ओनली टूल (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, सभी `isConcurrencySafe`) पंजीकृत होते हैं और कोई बाहरी नेटवर्क कॉल नहीं होती; 3 राइट टूल (`lsp_format`, `lsp_rename`, `lsp_code_action`) के लिए `enableWriteTools: true` आवश्यक है और वे `fs/write-intent` सैंडबॉक्स व `approveEscalation` साझा करते हैं।
- **एडिट अखंडता और संघर्ष सुरक्षा**: हर `WorkspaceEdit` लागू होने से पहले `start <= end`, CRLF संरक्षण और दस्तावेज़ संस्करण जाँचा जाता है; समवर्ती बदलाव पर `LSP_ACTION_CONFLICT` लौटाया जाता है।
- **निर्धारक मल्टी-प्रोजेक्ट रूटिंग और IDE बैकएंड**: `fileGlobs` → `projectMarkers` → `extensionToLanguage` क्रम में रूटिंग; `editor.enabled: true` पर बाहरी एडिटर के लिए `lsp.actions.list`, `lsp.actions.run` व `lsp.events` उपलब्ध होते हैं।

## आर्किटेक्चर और डेटा प्रवाह

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions रूटिंग, रीड-ओनली डायग्नोस्टिक्स और अनुमोदित राइट आरेख" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **निर्धारक रूटिंग और फ़ॉलबैक**: `fileGlobs` → `projectMarkers` → `extensionToLanguage` से सर्वर चुनकर उपलब्ध होने पर `ctx.lsp` को सौंपता है (`disableOwnClient: true` से केवल `ctx.lsp`), अन्यथा `src/path-probe.ts` के साथ स्थानीय stdio सर्वर चलाता है।
2. **सीमित रीड-ओनली क्वेरी**: 5 रीड-ओनली टूल `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` और `timeoutMs` सीमाओं में समवर्ती चलते हैं।
3. **अनुमोदित राइट और एडिटर प्रोटोकॉल**: `enableWriteTools: true` पर `WorkspaceEdit` पैच `fs/write-intent` व `approveEscalation` से गुजरते हैं; बाहरी IDE `lsp-actions/v1` stdio JSON-RPC से जुड़ते हैं।

## 3 मिनट में शुरुआत

### 1. प्लगइन इंस्टॉल करें

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. कम से कम एक लैंग्वेज सर्वर कॉन्फ़िगर करें

डिफ़ॉल्ट `servers: {}` कोई सबप्रोसेस शुरू नहीं करता। अपने profile patch में स्थानीय लैंग्वेज सर्वर (जैसे `typescript-language-server`) जोड़ें:

```yaml
- insert:
    - id: dsh-lsp-actions
      name: dsh-lsp-actions
      config:
        servers:
          typescript:
            command: typescript-language-server
            args: ["--stdio"]
            extensionToLanguage:
              ".ts": typescript
              ".tsx": typescriptreact
```

### 3. सेशन में डायग्नोस्टिक्स और सिंबल सत्यापित करें

प्रोफ़ाइल रीस्टार्ट करें और एजेंट से `src/index.ts` पर `lsp_diagnostics` तथा `lsp_symbols` चलाने को कहें।

## कॉन्फ़िगरेशन

| कुंजी | डिफ़ॉल्ट | विवरण |
| --- | --- | --- |
| `servers` | `{}` | लैंग्वेज सर्वर मैप (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`)। |
| `editor.enabled` | `false` | फ़्रोज़न `lsp-actions/v1` stdio JSON-RPC एडिटर प्रोटोकॉल सक्षम करता है। |
| `enableWriteTools` | `false` | 3 राइट टूल (`lsp_format`, `lsp_rename`, `lsp_code_action`) पंजीकृत करता है। |
| `maxDiagnostics` | `200` | प्रति `lsp_diagnostics` कॉल अधिकतम डायग्नोस्टिक प्रविष्टियाँ। |
| `maxResultChars` | `16000` | कॉन्टेक्स्ट विस्तार रोकने के लिए प्रति टूल उत्तर अधिकतम अक्षर। |
| `maxDocumentBytes` | `4000000` | लैंग्वेज सर्वर को भेजी जाने वाली अधिकतम फ़ाइल आकार सीमा (लगभग 4 MB)। |
| `timeoutMs` | `60000` | प्रति LSP अनुरोध टाइमआउट (मिलीसेकंड)। |
| `warnOnSeamOverlap` | `true` | कॉन्फ़िगर किए गए सर्वर आधिकारिक `ctx.lsp` से ओवरलैप होने पर चेतावनी देता है। |
| `disableOwnClient` | `false` | अंतर्निहित stdio क्लाइंट बंद कर केवल आधिकारिक `ctx.lsp` पर निर्भर रहता है। |

## टूल सरफेस और सुरक्षा सीमाएँ

- **5 डिफ़ॉल्ट रीड-ओनली टूल (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`।
- **3 वैकल्पिक राइट टूल (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action` (`fs/write-intent`, `approveEscalation`, CRLF सुरक्षा व `LSP_ACTION_CONFLICT` जाँच सहित)।
- **अनुमति और नेटवर्क सीमा**: केवल स्थानीय फ़ाइल सिस्टम और स्थानीय लैंग्वेज सर्वर सबप्रोसेस, शून्य डिफ़ॉल्ट नेटवर्क आउटबाउंड; `src/path-probe.ts` अज्ञात बाइनरी चलाए बिना `PATH`/`PATHEXT` की जाँच करता है।

## अतिरिक्त दस्तावेज़ और लाइसेंस

- एडिटर प्रोटोकॉल व उदाहरण: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- लाइसेंस: [Apache License 2.0](LICENSE) के तहत जारी।
