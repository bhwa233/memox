# 功能取舍原则

判断一个新功能是否值得加入 MemoX，先问：**它是在帮助用户利用已经记录的内容，还是在给用户增加维护知识库的工作？** 如果主要是后者，就不做。

# 正式发布

- 提交改动后使用 `pnpm cf:deploy` 串行发布，不要同时发起多次部署。
- 以发布开始时的北京时间生成 `YYYY.MM.DD.NN`，每天从 01 递增。仅部署成功后创建并推送同名 Git 标签。开发、测试、普通构建、提交和失败的部署不占号。
- 若已上线但标签推送失败，先用 `git push origin refs/tags/版本号` 补推，不要重新部署或覆盖已有标签。回滚使用原构建产物。
- 发布后核对远端标签，回复中注明版本号、北京时间及线上地址。

# Repository checks

- Reuse existing UI in `src/components/ui`, stores in `src/store`, and installed
  packages in `package.json` before adding dependencies or shared helpers.
- Run `pnpm exec tsc --noEmit` for type checking.
- Run `pnpm cf:next-build` to check the production Webpack build and generated
  Service Worker. The default Next.js Turbopack build does not generate this SW.
- Run `pnpm lint` for repository-wide ESLint checks. Configuration lives in
  `eslint.config.mjs`; generated Next.js, OpenNext, and Service Worker files are
  excluded. Use the installed Next.js flat presets without a legacy adapter.
- Jest is configured in `jest.config.mjs` with jsdom and no extra setup files.
  There is no script that enumerates test files. Add tests for meaningful logic
  or regressions; do not test configuration text or duplicate library behavior.
- Validate navigation caching in a real browser with the production SW,
  including slow responses with and without a cached page and auth redirects.
