#!/usr/bin/env bash
#
# 禾木人事（HR 管理系统）一键启动脚本
# 同时启动后端（Spring Boot / :8099）与前端（Umi / :8000），Ctrl+C 一键停止
#
# 用法：
#   ./start.sh             启动前后端（前端缺依赖时自动 npm install）
#   ./start.sh --reset     启动前清空 backend/data 运行期数据（恢复种子数据）
#   ./start.sh --install   启动前强制执行 npm install
#   ./start.sh -h          查看帮助
#
# 环境变量：
#   START_TIMEOUT          等待服务就绪的超时秒数（默认 180）
#   JAVA_HOME              指定 JDK 17
#

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
LOG_DIR="$ROOT_DIR/logs"
BACKEND_LOG="$LOG_DIR/backend.log"
FRONTEND_LOG="$LOG_DIR/frontend.log"

BACKEND_PORT=8099
FRONTEND_PORT=8000
START_TIMEOUT="${START_TIMEOUT:-180}"

RESET_DATA=0
FORCE_INSTALL=0

BACKEND_PID=""
FRONTEND_PID=""
TAIL_PIDS=()
CLEANED=0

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
禾木人事（HR 管理系统）一键启动脚本

用法：
  ./start.sh             启动后端（:8099）+ 前端（:8000）
  ./start.sh --reset     启动前清空 backend/data 运行期数据（恢复种子数据）
  ./start.sh --install   启动前强制执行 npm install
  ./start.sh -h          查看帮助

环境变量：
  START_TIMEOUT          等待服务就绪的超时秒数（默认 180）
  JAVA_HOME              指定 JDK 17

运行说明：
  - 前端日志：logs/frontend.log；后端日志：logs/backend.log
  - 按 Ctrl+C 会同时停止前后端进程
EOF
}

# ---------- 参数解析 ----------
while [ $# -gt 0 ]; do
  case "$1" in
    --reset)   RESET_DATA=1 ;;
    --install) FORCE_INSTALL=1 ;;
    -h|--help) usage; exit 0 ;;
    *)
      err "未知参数：$1"
      usage >&2
      exit 1
      ;;
  esac
  shift
done

# ---------- 进程 / 端口工具 ----------
port_in_use() {
  local port=$1
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1
  else
    nc -z 127.0.0.1 "$port" >/dev/null 2>&1
  fi
}

port_pids() {
  local port=$1
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true
  fi
}

kill_tree() {
  local pid=$1 signal=${2:-TERM}
  local children child
  children="$(pgrep -P "$pid" 2>/dev/null || true)"
  for child in $children; do
    kill_tree "$child" "$signal"
  done
  kill -"$signal" "$pid" 2>/dev/null || true
}

stop_port() {
  local port=$1 pids
  pids="$(port_pids "$port")"
  if [ -n "$pids" ]; then
    kill $pids 2>/dev/null || true
  fi
}

force_stop_port() {
  local port=$1 pids
  pids="$(port_pids "$port")"
  if [ -n "$pids" ]; then
    kill -9 $pids 2>/dev/null || true
  fi
}

cleanup() {
  [ "$CLEANED" -eq 1 ] && return 0
  CLEANED=1
  trap - INT TERM EXIT

  # 尚未启动任何服务时静默退出
  if [ -z "$BACKEND_PID" ] && [ -z "$FRONTEND_PID" ] && [ "${#TAIL_PIDS[@]}" -eq 0 ]; then
    return 0
  fi

  printf '\n'
  info '正在停止前后端服务...'

  # 停止日志跟随
  for pid in "${TAIL_PIDS[@]:-}"; do
    [ -n "${pid:-}" ] && kill_tree "$pid" TERM
  done

  [ -n "$FRONTEND_PID" ] && kill_tree "$FRONTEND_PID" TERM
  [ -n "$BACKEND_PID" ] && kill_tree "$BACKEND_PID" TERM

  # 兜底：释放仍占用端口的子进程（如 Gradle 派生的 Java、umi 的 node 进程）
  stop_port "$FRONTEND_PORT"
  stop_port "$BACKEND_PORT"

  sleep 1
  force_stop_port "$FRONTEND_PORT"
  force_stop_port "$BACKEND_PORT"

  ok '已全部停止'
}

trap 'cleanup; exit 130' INT
trap 'cleanup; exit 143' TERM
trap 'cleanup' EXIT

# ---------- 环境检查 ----------
check_prereqs() {
  local missing=0

  if ! command -v node >/dev/null 2>&1; then
    err '未找到 node，请安装 Node.js ≥ 18.18（推荐 20 LTS）'
    missing=1
  else
    local node_ver node_major node_minor
    node_ver="$(node -v | sed 's/^v//')"
    node_major="${node_ver%%.*}"
    node_minor="$(printf '%s' "$node_ver" | cut -d. -f2)"
    if [ "$node_major" -lt 18 ] || { [ "$node_major" -eq 18 ] && [ "$node_minor" -lt 18 ]; }; then
      err "Node.js 版本过低（当前 v${node_ver}，需要 ≥ 18.18）"
      missing=1
    fi
  fi

  if ! command -v npm >/dev/null 2>&1; then
    err '未找到 npm'
    missing=1
  fi

  if ! command -v curl >/dev/null 2>&1; then
    err '未找到 curl，无法探测后端就绪状态'
    missing=1
  fi

  if ! command -v java >/dev/null 2>&1; then
    err '未找到 java，请安装 JDK 17'
    missing=1
  else
    local java_ver java_major
    java_ver="$(java -version 2>&1 | head -n 1 | sed -E 's/.*"([^"]+)".*/\1/')"
    java_major="${java_ver%%.*}"
    if [ "$java_major" -lt 17 ]; then
      err "JDK 版本过低（当前 ${java_ver}，需要 JDK 17）"
      missing=1
    elif [ "$java_major" -ne 17 ]; then
      warn "检测到 JDK ${java_ver}，项目 toolchain 要求 17，Gradle 可能需要额外查找 JDK 17"
    fi
  fi

  if [ ! -f "$BACKEND_DIR/gradlew" ]; then
    err '未找到 backend/gradlew，请确认项目目录完整'
    missing=1
  elif [ ! -x "$BACKEND_DIR/gradlew" ]; then
    chmod +x "$BACKEND_DIR/gradlew" 2>/dev/null || true
  fi

  return "$missing"
}

check_ports() {
  local conflict=0
  if port_in_use "$BACKEND_PORT"; then
    err "端口 $BACKEND_PORT 已被占用，请先释放后再启动（后端默认 8099）"
    conflict=1
  fi
  if port_in_use "$FRONTEND_PORT"; then
    err "端口 $FRONTEND_PORT 已被占用，请先关闭已运行的前端 dev 实例（前端默认 8000）"
    conflict=1
  fi
  return "$conflict"
}

# ---------- 日志跟随 ----------
stream_log() {
  local file=$1 prefix=$2
  (
    tail -n +1 -f "$file" 2>/dev/null | while IFS= read -r line; do
      printf '%s %s\n' "$prefix" "$line"
    done
  ) 2>/dev/null &
  TAIL_PIDS+=("$!")
  # 从作业表移除，避免退出时打印 Terminated / Done 噪声
  disown "${TAIL_PIDS[${#TAIL_PIDS[@]}-1]}" 2>/dev/null || true
}

# ---------- 启动后端 ----------
start_backend() {
  info "启动后端（Spring Boot，端口 ${BACKEND_PORT}）..."
  ( cd "$BACKEND_DIR" && exec ./gradlew bootRun --console=plain ) >> "$BACKEND_LOG" 2>&1 &
  BACKEND_PID=$!
  disown "$BACKEND_PID" 2>/dev/null || true
  stream_log "$BACKEND_LOG" '[backend]'
}

wait_for_backend() {
  local deadline=$((SECONDS + START_TIMEOUT))
  while [ "$SECONDS" -lt "$deadline" ]; do
    if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
      err '后端进程已退出，最后 30 行日志：'
      tail -n 30 "$BACKEND_LOG" >&2 || true
      exit 1
    fi
    # 业务接口需要登录鉴权，未登录会返回 401，因此只要拿到 HTTP 状态码即视为后端已就绪
    local probe_code
    probe_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "http://localhost:${BACKEND_PORT}/api/stats" 2>/dev/null || true)
    if [ -n "${probe_code}" ] && [ "${probe_code}" != '000' ]; then
      return 0
    fi
    sleep 1
  done
  err "等待后端就绪超时（${START_TIMEOUT}s），请查看日志：$BACKEND_LOG"
  exit 1
}

# ---------- 启动前端 ----------
start_frontend() {
  info "启动前端（Umi，端口 ${FRONTEND_PORT}）..."
  ( cd "$FRONTEND_DIR" && exec env PORT="$FRONTEND_PORT" npm run dev ) >> "$FRONTEND_LOG" 2>&1 &
  FRONTEND_PID=$!
  disown "$FRONTEND_PID" 2>/dev/null || true
  stream_log "$FRONTEND_LOG" '[frontend]'
}

wait_for_frontend() {
  local deadline=$((SECONDS + START_TIMEOUT))
  while [ "$SECONDS" -lt "$deadline" ]; do
    if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
      err '前端进程已退出，最后 30 行日志：'
      tail -n 30 "$FRONTEND_LOG" >&2 || true
      exit 1
    fi
    if port_in_use "$FRONTEND_PORT"; then
      return 0
    fi
    sleep 1
  done
  err "等待前端就绪超时（${START_TIMEOUT}s），请查看日志：$FRONTEND_LOG"
  exit 1
}

# ---------- 主流程 ----------
info '检查运行环境...'
if ! check_prereqs; then
  err '环境不满足要求，启动中止'
  exit 1
fi

if ! check_ports; then
  exit 1
fi

if [ "$RESET_DATA" -eq 1 ]; then
  info '清空运行期数据 backend/data（重启后将恢复种子数据）'
  rm -rf "$BACKEND_DIR/data"
fi

if [ "$FORCE_INSTALL" -eq 1 ] || [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  info '安装前端依赖（npm install，首次可能较慢）...'
  ( cd "$FRONTEND_DIR" && npm install )
fi

mkdir -p "$LOG_DIR"
: > "$BACKEND_LOG"
: > "$FRONTEND_LOG"

start_backend
wait_for_backend
ok "后端已就绪：http://localhost:$BACKEND_PORT"

start_frontend
wait_for_frontend

printf '\n'
ok "后端：http://localhost:${BACKEND_PORT}  （接口 /api，日志 ${BACKEND_LOG}）"
ok "前端：http://localhost:${FRONTEND_PORT}  （日志 ${FRONTEND_LOG}）"
info '按 Ctrl+C 同时停止前后端'
printf '\n'

# 保持前台等待，任一服务退出则整体退出并清理
while true; do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    err '后端进程已退出，正在停止前端...'
    exit 1
  fi
  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    err '前端进程已退出，正在停止后端...'
    exit 1
  fi
  sleep 1
done
