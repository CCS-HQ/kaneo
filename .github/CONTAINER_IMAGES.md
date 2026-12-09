# 打包并发布 Kaneo 镜像

`Publish Kaneo image` 为 fork 提供独立的 Docker 镜像发布流程，使用 GitHub 托管 runner 和仓库自带的 `GITHUB_TOKEN`，不需要 Blacksmith 或额外 PAT。

## 使用方式

1. 将工作流合入仓库默认分支。
2. 在 GitHub 的 **Actions → Publish Kaneo image → Run workflow** 中选择默认分支。
3. 选择架构：东京服务器使用 `linux/amd64`；需要兼容 ARM64 时选择 `linux/amd64,linux/arm64`。
4. 选择是否同时更新 `latest`，然后运行。
5. 从运行摘要中复制镜像 digest，用于后续部署。

工作流会先构建 AMD64 镜像，在隔离 Docker 网络中启动临时 PostgreSQL 16 和应用，检查数据库初始化、`/api/health` 与网页根路径。检查通过后，才登录 GHCR 并发布指定架构。ARM64 会构建但没有单独进行运行时烟测。临时容器、网络和数据库匿名卷在脚本退出时清理，不使用任何生产数据或凭据。

## 发布结果

在 `CCS-HQ/kaneo` 中运行时，镜像地址为 `ghcr.io/ccs-hq/kaneo`：

- `sha-<完整提交 SHA>`：按源码提交查找；同一提交重新打包可能更新此标签。
- `build-<运行 ID>-<重跑序号>`：区分每一次构建。
- `latest`：仅在勾选 `publish_latest` 时更新。

部署时优先使用摘要中输出的 `ghcr.io/ccs-hq/kaneo@sha256:...`。源码版本号可能仍是 `2.50.0`，不能仅凭版本号判断是否包含 fork 的改动。

首次发布后检查 GHCR Package 的可见性。若服务器需要匿名拉取，需将该包设为 Public；若保留 Private，服务器需要单独配置只读拉取凭据。若已有同名包导致 `GITHUB_TOKEN` 发布被拒绝，检查该包是否关联到本仓库以及是否授予本仓库 Actions 访问权限。

## 部署边界

本流程只打包和发布，不登录服务器、不更新 Compose、不修改线上数据库，也不创建 GitHub Release 或修改源码版本号。只允许从默认分支运行；同一时间最多执行一个发布任务，减少同时更新镜像标签的冲突。

启动检查只验证空数据库初始化，并不替代完整单元测试、端到端测试或已有数据的迁移演练。部署新镜像前，应备份数据库、配置和附件，并在隔离环境验证现有数据的迁移。保留旧镜像及对应数据库备份用于回滚；不要执行 `docker compose down -v`。
