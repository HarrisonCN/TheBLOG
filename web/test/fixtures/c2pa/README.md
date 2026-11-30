# C2PA 测试样本（1.66）

- `CA.jpg`、`XCA.jpg`：来自 [contentauth/c2pa-rs](https://github.com/contentauth/c2pa-rs) 的测试样本（`sdk/tests/fixtures/`，MIT 或 Apache-2.0 双许可）。
  `CA.jpg` 带有效的内嵌凭证（测试证书签名）；`XCA.jpg` 是签名后被改过的版本（凭证无效）。
- `*.store.json`：用 `@contentauth/c2pa-web` 0.17.2 在 Chromium 里读取上面的样本（以及同一仓库的 `C.jpg`、`cloud.jpg`）得到的
  `Reader.manifestStore()` 结果，二进制资源换成了 `<N bytes>` 占位。`cloud.jpg` 的凭证不在文件里，而是 XMP 里的远程地址，
  本站不读远程凭证（见 docs/content-credentials.md），这里只用它的 store 测摘要。
