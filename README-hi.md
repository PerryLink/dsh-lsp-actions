# dsh-lsp-actions

**अपने एजेंट को वास्तविक भाषा सर्वरों के साथ कोड लिखने और सुधारने दें — एक ही एक्शन सतह में डायग्नोस्टिक्स, फ़ॉर्मेटिंग, कम्प्लीशन, कोड एक्शन, सिंबल, सिग्नेचर हेल्प, इनले हिंट्स और रीनेम।**

[简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md) · [त्वरित शुरुआत](#त्वरित-शुरुआत) · [कॉन्फ़िगरेशन](#कॉन्फ़िगरेशन) · [सामान्य प्रश्न](#सामान्य-प्रश्न)

[![npm](https://img.shields.io/npm/v/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-lsp-actions/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-lsp-actions/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE) [![npm downloads](https://img.shields.io/npm/dm/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-lsp-actions?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-lsp-actions?ref=badge)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (सत्यापित `0.1.2-rc.1` से `0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · कम्युनिटी प्लगइन, DeepSeek से संबद्ध नहीं
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **31,366** (2026-08-15 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-08-15:2026-12-21/dsh-lsp-actions); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

![dsh-lsp-actions real tool-result card](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

*वास्तविक स्क्रीनशॉट (2026-12-13, DSH `dsh-v0.3.0-rc.1`): वास्तविक stdio भाषा सर्वर द्वारा लौटाए गए `lsp_diagnostics` परिणाम (1 Error, 1 Warning, 1 Information) दिखाता Web UI, साथ ही उसी टर्न में रीड-ओनली `lsp_code_action` और `lsp_completion` कॉल।*

## अवलोकन

`dsh-lsp-actions` DeepSeek Harness के लिए LSP एक्शन सतह प्रदान करता है। जहाँ आधिकारिक `ctx.lsp` सीम नेविगेशन संभालता है, यह प्लगइन आठ `lsp_*` टूल और एक फ़्रोज़न JSON-RPC एडिटर एक्शन प्रोटोकॉल (`lsp.actions.*` / `lsp-actions/v1`) के साथ एक्शन लूप पूरा करता है ताकि VS Code जैसे एडिटर इसे IDE बैकएंड के रूप में उपयोग कर सकें; `0.6.0` से इसमें शून्य साइड-इफ़ेक्ट `PATH`/`PATHEXT` भाषा सर्वर ऑटो-डिस्कवरी (`src/path-probe.ts`) भी शामिल है।

डिफ़ॉल्ट रूप से केवल पाँच रीड-ओनली टूल पंजीकृत होते हैं और प्लगइन शून्य नेटवर्क अनुरोध करता है। लेखन-सक्षम टूल `enableWriteTools: true` के पीछे ऑप्ट-इन हैं और आधिकारिक `write` व `edit` द्वारा उपयोग की जाने वाली ठीक वही `fs/write-intent` सैंडबॉक्स और अनुमोदन पाइपलाइन साझा करते हैं।

## त्वरित शुरुआत

### 1. इंस्टॉल करें

```sh
dsh plugin --profile web add dsh-lsp-actions
```

### 2. कम से कम एक भाषा सर्वर कॉन्फ़िगर करें

डिफ़ॉल्ट `servers: {}` कुछ भी स्पॉन नहीं करता। अपने प्रोफ़ाइल पैच में अपने `PATH` पर पहले से इंस्टॉल भाषा सर्वर (जैसे `typescript-language-server`) जोड़ें:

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

### 3. सत्र में डायग्नोस्टिक्स सत्यापित करें

प्रोफ़ाइल पुनरारंभ करें और एजेंट से किसी स्रोत फ़ाइल का निरीक्षण करने को कहें:

> Run `lsp_diagnostics` on `src/index.ts` and list any errors or warnings.

## मुख्य क्षमताएँ

- **आठ LSP एक्शन टूल**: डिफ़ॉल्ट रूप से पंजीकृत पाँच रीड-ओनली टूल (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`) और `enableWriteTools: true` के पीछे तीन लेखन-सक्षम टूल (`lsp_format`, `lsp_rename`, `lsp_code_action`)।
- **आधिकारिक `ctx.lsp` सीम प्रथम**: `ActionRunner` प्रदाता इंटरफ़ेस के माध्यम से प्रति-कॉल `ctx.lsp` को हल करता है और कोई सीम प्रदाता न मिलने पर अंतर्निहित stdio भाषा-सर्वर क्लाइंट पर फ़ॉलबैक करता है।
- **निर्धारक मल्टी-प्रोजेक्ट रूटिंग**: `fileGlobs` → निकटतम पूर्वज `projectMarkers` → `extensionToLanguage` के क्रम में फ़ाइलों का मिलान करता है, जिससे एक ही मोनोरेपो में Node और Deno ऐप अपनी `.ts` फ़ाइलों को बिना नाज़ुक पथ नियमों के संबंधित सर्वर तक रूट कर सकें।
- **सैंडबॉक्स और संघर्ष सुरक्षा**: सभी लेखन `fs/write-intent` और सक्रिय सैंडबॉक्स नीति से होकर गुजरते हैं; पुरानी डिस्क रीड, ओवरलैपिंग संपादन या वर्कस्पेस के बाहर के पथ चुपचाप ओवरराइट करने के बजाय `LSP_ACTION_CONFLICT` के साथ विफल होते हैं।
- **फ़्रोज़न एडिटर एक्शन प्रोटोकॉल (`lsp-actions/v1`)**: हेडलेस बैकएंड पर `editor.enabled: true` होने पर, 12 स्थिर त्रुटि कोड और `examples/vscode/` में UI-only VS Code एक्सटेंशन के साथ JSON-RPC stdio पर `lsp.actions.list`, `lsp.actions.run`, और `lsp.events` उपलब्ध कराता है।

## यह कैसे काम करता है

![dsh-lsp-actions workflow](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

प्रत्येक टूल या एडिटर-प्रोटोकॉल कॉल पहले वर्कस्पेस सीमाओं और सैंडबॉक्स अनुमतियों को सत्यापित करता है, फिर `ActionRunner` को `ctx.lsp` पर डिस्पैच करने या मेल खाने वाले अंतर्निहित stdio भाषा सर्वर को आवश्यकतानुसार स्पॉन करने के लिए कहता है। आउटपुट आइटम संख्या, वर्ण सीमा, दस्तावेज़ बाइट सीमा और टाइमआउट बजट से सीमित होते हैं। डिस्क पर किसी भी लेखन से पहले सभी प्रभावित फ़ाइलों में संघर्ष की पूर्व-जांच होती है और उन्हें `fs/write-intent` के माध्यम से रूट किया जाता है।

## कमांड, टूल और UI

| सतह | प्रकार | डिफ़ॉल्ट | उद्देश्य |
|---|---|---|---|
| `lsp_diagnostics` | रीड टूल | सक्षम | किसी फ़ाइल के वर्तमान डायग्नोस्टिक्स (गंभीरता, सीमा, संदेश, स्रोत) प्राप्त करें |
| `lsp_symbols` | रीड टूल | सक्षम | दस्तावेज़ या वर्कस्पेस सिंबल क्वेरी करें |
| `lsp_signature` | रीड टूल | सक्षम | किसी स्थान पर फ़ंक्शन सिग्नेचर सहायता प्राप्त करें |
| `lsp_inlay_hints` | रीड टूल | सक्षम | किसी सीमा के लिए प्रकार और पैरामीटर इनले हिंट्स प्राप्त करें |
| `lsp_completion` | रीड टूल | सक्षम | कर्सर स्थान पर कम्प्लीशन उम्मीदवार प्राप्त करें |
| `lsp_format` | राइट टूल | ऑप्ट-इन (`enableWriteTools: true`) | दस्तावेज़ फ़ॉर्मेट करें और `fs/write-intent` के जरिए लिखें |
| `lsp_rename` | राइट टूल | ऑप्ट-इन (`enableWriteTools: true`) | लेखन-पूर्व संघर्ष जांच के साथ फ़ाइलों में सिंबल का नाम बदलें |
| `lsp_code_action` | रीड/राइट टूल | ऑप्ट-इन (`enableWriteTools: true`) | भाषा सर्वर से क्विक फ़िक्स और रीफ़ैक्टरिंग सूचीबद्ध या लागू करें |
| `lsp.actions.*` / `lsp.events` | JSON-RPC प्रोटोकॉल | ऑप्ट-इन (`editor.enabled: true`) | `examples/vscode/` जैसे बाहरी एडिटर के लिए फ़्रोज़न `lsp-actions/v1` प्रोटोकॉल |

## कॉन्फ़िगरेशन

नौ सबसे सामान्य कुंजियाँ नीचे सूचीबद्ध हैं; सभी 16 कुंजियों और `LspServerEntry` रूटिंग विवरण के लिए [docs/configuration.md](docs/configuration.md) देखें।

| कुंजी | डिफ़ॉल्ट | अर्थ |
|---|---|---|
| `servers` | `{}` | नामित भाषा सर्वर; खाली मैप कोई अंतर्निहित सर्वर स्पॉन नहीं करता |
| `editor.enabled` | `false` | JSON-RPC stdio एडिटर एक्शन प्रोटोकॉल सेवा दें (केवल हेडलेस बैकएंड) |
| `enableWriteTools` | `false` | लेखन-सक्षम टूल (`lsp_format`, `lsp_rename`, `lsp_code_action`) पंजीकृत करें; `editor.enabled` को प्रभावित नहीं करता |
| `maxDiagnostics` | `200` | प्रति कॉल लौटाए जाने वाले अधिकतम डायग्नोस्टिक्स |
| `maxResultChars` | `16000` | प्रति परिणाम अधिकतम रेंडर वर्ण |
| `maxDocumentBytes` | `4000000` | बाइट्स में पढ़ी जाने वाली अधिकतम फ़ाइल आकार |
| `timeoutMs` | `60000` | होस्ट टाइमआउट नीति द्वारा लागू प्रति-कॉल टाइमआउट बजट (ms) |
| `warnOnSeamOverlap` | `true` | जब `ctx.lsp` और स्थानीय `servers` दोनों कॉन्फ़िगर हों तो लोड समय पर चेतावनी दें |
| `disableOwnClient` | `false` | कभी अंतर्निहित सर्वर स्पॉन न करें; पूरी तरह `ctx.lsp` पर निर्भर रहें |

## सुरक्षा सीमाएँ, अनुमतियाँ और सीमाएँ

- **घोषित अनुमतियाँ**: `fs:read`, `fs:write`, `subprocess:spawn`, `network:none`। प्लगइन शून्य नेटवर्क कॉल करता है; देखें [PRIVACY.md](PRIVACY.md)।
- **रीड-ओनली और एस्केलेशन सुरक्षा**: रीड-ओनली सत्रों में लेखन टूल किसी भी भाषा सर्वर से संपर्क करने से पहले ही `LSP_ACTION_READ_ONLY` के साथ विफल होते हैं; व्यापक अनुमतियों के लिए `approveEscalation` आवश्यक है और अनुमोदक न होने पर `LSP_ACTION_APPROVAL_UNAVAILABLE` के साथ सुरक्षित विफल होता है।
- **संघर्ष पूर्व-जांच**: पढ़ने के बाद डिस्क परिवर्तन, ओवरलैपिंग संपादन या वर्कस्पेस के बाहर के पथ `LSP_ACTION_CONFLICT` के साथ स्पष्ट विफल होते हैं; `lsp_rename` पहले लेखन से पूर्व हर लक्ष्य फ़ाइल को सत्यापित करता है।
- **कोई बंडल सर्वर बाइनरी नहीं**: भाषा सर्वर (जैसे `typescript-language-server`, `pyright-langserver`, `rust-analyzer`, या `deno`) आपके होस्ट के `PATH` पर इंस्टॉल होने चाहिए।

## संगतता

| आयाम | आवश्यकता |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` (सत्यापित `0.1.2-rc.1` से `0.4.0-rc.1`) |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| पीयर निर्भरताएँ | `@deepseek-ai/dsh-fs`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-sandbox`, `@deepseek-ai/dsh-subprocess`, `@deepseek-ai/dsh-tools` |
| जीवनचक्र | ट्रांज़ैक्शनल प्रोफ़ाइल-बंडल इंस्टॉल, होस्ट पुनरारंभ पर सक्रिय, `dispose` सबप्रोसेस सफ़ाई समर्थित |

## एक्सटेंशन और उन्नत उपयोग

- **`projectMarkers` के साथ मोनोरेपो रूटिंग**: `extensionToLanguage` को `projectMarkers` (जैसे `package.json` बनाम `deno.json`) के साथ जोड़ें ताकि कई रनटाइम `.ts` फ़ाइलों को साफ़ तौर पर साझा करें; देखें [docs/configuration.md](docs/configuration.md)।
- **VS Code उदाहरण क्लाइंट**: `examples/vscode/` इस प्लगइन से सीधे `lsp.actions.*` बोलने वाला UI-only VS Code एक्सटेंशन प्रदान करता है।
- **निष्क्रिय प्रक्रिया पुनर्प्राप्ति**: निष्क्रिय भाषा-सर्वर प्रक्रियाओं को स्वतः बंद करने के लिए किसी भी `servers` प्रविष्टि पर सकारात्मक `idleTimeoutMs` सेट करें (डिफ़ॉल्ट `0` उन्हें सक्रिय रखता है)।

## सामान्य प्रश्न

### डिफ़ॉल्ट `servers: {}` के साथ क्या होता है? क्या यह चुपचाप विफल होता है?

नहीं। पाँच रीड-ओनली टूल अभी भी पंजीकृत होते हैं, और बिना मेल खाने वाली सर्वर प्रविष्टि या `ctx.lsp` सीम प्रदाता के कोई भी कॉल `LSP_ACTION_UNAVAILABLE` के साथ स्पष्ट विफल होता है। चूँकि सीम प्रति-कॉल हल होता है, बाद में `ctx.lsp` माउंट करना बिना रीलोड किए काम करता है।

### क्या लेखन टूल सैंडबॉक्स या अनुमोदन संकेतों को बायपास कर सकते हैं?

नहीं। लेखन टूल केवल `enableWriteTools: true` होने पर पंजीकृत होते हैं और हमेशा `fs/write-intent` वॉटरफ़ॉल, सैंडबॉक्स नीति और `approveEscalation` से गुजरते हैं, अनुमोदक न होने पर सुरक्षित विफल होते हैं।

### क्या पढ़ने के बाद संशोधित फ़ाइल ओवरराइट हो जाएगी?

नहीं। डिस्क परिवर्तन, ओवरलैपिंग संपादन या वर्कस्पेस के बाहर के लक्ष्य `LSP_ACTION_CONFLICT` ट्रिगर करते हैं, और `lsp_rename` पहले लेखन से पहले हर प्रभावित फ़ाइल की पूर्व-जांच करता है।

### क्या यह अन्य प्लगइन के टूल, इवेंट या UI स्लॉट से टकराता है?

नहीं। प्रत्येक टूल `lsp_` नेमस्पेस में है, कोई सेवा कुंजी, क्लाइंट स्लॉट या `webServer` रूट पंजीकृत नहीं है, और साझा `fs/write-intent` लिसनर हमेशा `next()` द्वारा आगे बढ़ाता है।

## पारिस्थितिकी तंत्र और अंतर-संचालनीयता

- आधिकारिक `ctx.lsp` सीम के साथ स्वच्छ रूप से काम करता है (`warnOnSeamOverlap` और `disableOwnClient` ओवरलैप व्यवहार नियंत्रित करते हैं)।
- सुरक्षित रीफ़ैक्टर और सत्यापन के लिए [dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind) और [dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck) के साथ अच्छी तरह जुड़ता है।
- परिवार के सभी 99 प्लगइन [docs/family.md](docs/family.md) में देखें।

## विकास और लाइसेंस

मुख्य रिपॉजिटरी: [PerryLink/dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions) ([Gitee मिरर](https://gitee.com/perrylink/dsh-lsp-actions))। समस्याएँ [Issues](https://github.com/PerryLink/dsh-lsp-actions/issues) में रिपोर्ट करें।

```sh
pnpm run check
pnpm run check:readmes
```

लाइसेंस: [Apache-2.0](LICENSE)।

<!-- automd:footer -->
<!-- /automd:footer -->
