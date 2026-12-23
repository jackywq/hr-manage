#!/usr/bin/env bash
#
# 禾木人事（HR 管理系统）重启脚本
# 先调用 stop.sh 停止前后端，再调用 start.sh 重新启动（前台运行，Ctrl+C 一键停止）
#
# 用法：
#   ./restart.sh             重启前后端（前端缺依赖时自动 npm install）
#   ./restart.sh --reset     重启前清空 backend/data 运行期数据（恢复种子数据）
#   ./restart.sh --install   重启前强制执行 npm install
#   ./restart.sh -h          查看帮助
#
# 环境变量：
#   START_TIMEOUT          等待服务就绪的超时秒数（默认 180）
#   STOP_TIMEOUT           等待服务退出的超时秒数（默认 10）
#   JAVA_HOME              指定 JDK 17
#

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ---------- 输出辅助 ----------
if [ -t 1 ]; then
  C_INFO='\033[1;34m'
  C_ERR='\033[1;31m'
  C_END='\033[0m'
else
  C_INFO=''
  C_ERR=''
  C_END=''
fi

info() { printf "${C_INFO}▶ %s${C_END}\n" "$*"; }
err()  { printf "${C_ERR}✘ %s${C_END}\n" "$*" >&2; }

usage() {
  cat <<'EOF'
禾木人事（HR 管理系统）重启脚本

用法：
  ./restart.sh             重启后端（:8099）+ 前端（:8000）
  ./restart.sh --reset     重启前清空 backend/data 运行期数据（恢复种子数据）
  ./restart.sh --install   重启前强制执行 npm install
  ./restart.sh -h          查看帮助

环境变量：
  START_TIMEOUT          等待服务就绪的超时秒数（默认 180）
  STOP_TIMEOUT           等待服务退出的超时秒数（默认 10）
  JAVA_HOME              指定 JDK 17
EOF
}

# ---------- 参数校验 ----------
for arg in "$@"; do
  case "$arg" in
    --reset|--install) ;;
    -h|--help) usage; exit 0 ;;
    *)
      err "未知参数：$arg"
      usage >&2
      exit 1
      ;;
  esac
done

# ---------- 主流程 ----------
bash "$ROOT_DIR/stop.sh"

info '重新启动前后端服务...'
exec bash "$ROOT_DIR/start.sh" "$@"
