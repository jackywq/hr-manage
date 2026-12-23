#!/usr/bin/env bash
#
# 禾木人事（HR 管理系统）停止脚本
# 停止 start.sh 启动的前后端服务（后端 Spring Boot / :8099、前端 Umi / :8000）
#
# 用法：
#   ./stop.sh       停止前后端服务
#   ./stop.sh -h    查看帮助
#
# 环境变量：
#   STOP_TIMEOUT    等待进程退出的超时秒数（默认 10）
#

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

BACKEND_PORT=8099
FRONTEND_PORT=8000
STOP_TIMEOUT="${STOP_TIMEOUT:-10}"

# ---------- 输出辅助 ----------
if [ -t 1 ]; then
  C_INFO='\033[1;34m'
  C_OK='\033[1;32m'
  C_WARN='\033[1;33m'
  C_ERR='\033[1;31m'
  C_END='\033[0m'
else
  C_INFO=''
  C_OK=''
  C_WARN=''
  C_ERR=''
  C_END=''
fi

info() { printf "${C_INFO}▶ %s${C_END}\n" "$*"; }
ok()   { printf "${C_OK}✔ %s${C_END}\n" "$*"; }
warn() { printf "${C_WARN}! %s${C_END}\n" "$*"; }
err()  { printf "${C_ERR}✘ %s${C_END}\n" "$*" >&2; }

usage() {
  cat <<'EOF'
禾木人事（HR 管理系统）停止脚本

用法：
  ./stop.sh       停止后端（:8099）与前端（:8000）
  ./stop.sh -h    查看帮助

环境变量：
  STOP_TIMEOUT    等待进程退出的超时秒数（默认 10）
EOF
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') ;;
  *)
    err "未知参数：$1"
    usage >&2
    exit 1
    ;;
esac

# ---------- 进程 / 端口工具 ----------
port_pids() {
  local port=$1
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true
  fi
}

port_in_use() {
  [ -n "$(port_pids "$1")" ]
}

# 查找当前项目根目录下由 bash/sh 执行的 start.sh 进程（避免误匹配 restart.sh、编辑器等）
start_pids() {
  local pid cmd argv0 script cwd
  for pid in $(pgrep -f 'start\.sh' 2>/dev/null || true); do
    [ "$pid" = "$$" ] && continue
    cmd="$(ps -o command= -p "$pid" 2>/dev/null || true)"
    argv0="$(printf '%s\n' "$cmd" | awk '{print $1}')"
    script="$(printf '%s\n' "$cmd" | awk '{print $2}')"
    case "$(basename "${argv0:-}")" in
      bash|sh|zsh|dash) ;;
      *) continue ;;
    esac
    if [ "$(basename "${script:-}")" != 'start.sh' ]; then
      continue
    fi
    if [ "${script#/}" != "$script" ]; then
      [ "$script" = "$ROOT_DIR/start.sh" ] || continue
    else
      cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1 || true)"
      [ "$cwd" = "$ROOT_DIR" ] || continue
    fi
    printf '%s\n' "$pid"
  done
  return 0
}

any_running() {
  [ -n "$(start_pids)" ] || port_in_use "$FRONTEND_PORT" || port_in_use "$BACKEND_PORT"
}

# ---------- 主流程 ----------
if ! command -v lsof >/dev/null 2>&1; then
  err '未找到 lsof，无法定位占用端口的进程'
  exit 1
fi

if ! any_running; then
  ok '未发现运行中的前后端服务'
  exit 0
fi

info '正在停止前后端服务...'

# 优先结束 start.sh：由其 trap 统一清理日志跟随与子进程
pids="$(start_pids)"
if [ -n "$pids" ]; then
  kill $pids 2>/dev/null || true
  sleep 1
fi

# 兜底：直接停止仍占用端口的进程（start.sh 异常退出或服务单独启动的情况）
for port in "$FRONTEND_PORT" "$BACKEND_PORT"; do
  p="$(port_pids "$port")"
  if [ -n "$p" ]; then
    kill $p 2>/dev/null || true
  fi
done

deadline=$((SECONDS + STOP_TIMEOUT))
while [ "$SECONDS" -lt "$deadline" ]; do
  if ! any_running; then
    ok '已全部停止'
    exit 0
  fi
  sleep 1
done

# 超时后强制结束残留进程
warn "等待退出超时（${STOP_TIMEOUT}s），强制结束残留进程"
for pid in $(start_pids); do
  kill -9 "$pid" 2>/dev/null || true
done
for port in "$FRONTEND_PORT" "$BACKEND_PORT"; do
  for pid in $(port_pids "$port"); do
    kill -9 "$pid" 2>/dev/null || true
  done
done
sleep 1

if ! any_running; then
  ok '已全部停止'
else
  err '仍有进程占用端口，请手动检查：'
  for port in "$FRONTEND_PORT" "$BACKEND_PORT"; do
    p="$(port_pids "$port")"
    if [ -n "$p" ]; then
      err "  端口 ${port}：$(printf '%s' "$p" | tr '\n' ' ')"
    fi
  done
  exit 1
fi
