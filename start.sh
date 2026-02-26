#!/bin/bash
# BTC Guardian Startup Script
# Deploy to minipc@192.168.16.205 via SSH or run locally on the target machine.
#
# Quick start:
#   ssh minipc@192.168.16.205
#   cd btcguardian && ./start.sh
#
# With rebuild:   ./start.sh --rebuild
# Dev hot-reload: ./start.sh --dev
# Stop services:  ./start.sh --stop

set -e

# ── Colours ──────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# ── Port config (all starting from 3300) ─────────────────────────────────────
FRONTEND_PORT=3300   # nginx production build
DEV_PORT=3301        # Vite hot-reload dev server
export FRONTEND_PORT DEV_PORT

# ── Argument parsing ──────────────────────────────────────────────────────────
REBUILD=""
DEV_MODE=""
STOP=""
CLEAN=""

for arg in "$@"; do
    case $arg in
        --rebuild|-r)
            REBUILD="--build"
            echo -e "${YELLOW}🔄 Rebuild mode enabled${NC}"
            ;;
        --dev|-d)
            DEV_MODE="true"
            echo -e "${YELLOW}🛠️  Development mode (hot-reload on port ${DEV_PORT})${NC}"
            ;;
        --stop|-s)
            STOP="true"
            ;;
        --clean|-c)
            CLEAN="true"
            ;;
        --install-hooks|-i)
            echo -e "${YELLOW}🔧 Installing git post-merge hook…${NC}"
            if [ -d .git ]; then
                mkdir -p .git/hooks
                cat > .git/hooks/post-merge <<'HOOK'
#!/bin/sh
chmod +x start.sh || true
HOOK
                chmod +x .git/hooks/post-merge
                echo -e "${GREEN}✅ .git/hooks/post-merge installed.${NC}"
            else
                echo -e "${RED}❌ Not a git repository.${NC}"
            fi
            exit 0
            ;;
        --help|-h)
            echo ""
            echo "BTC Guardian Startup Script"
            echo ""
            echo "Usage: ./start.sh [options]"
            echo ""
            echo "Options:"
            echo "  -r, --rebuild    Rebuild Docker images (no cache)"
            echo "  -d, --dev        Start Vite hot-reload dev server on port ${DEV_PORT}"
            echo "  -s, --stop       Stop all containers"
            echo "  -c, --clean      Remove containers + images (keeps .env)"
            echo "  -i, --install-hooks  Install git post-merge hook"
            echo "  -h, --help       Show this message"
            echo ""
            echo "Port map:"
            echo "  ${FRONTEND_PORT}  →  nginx (production build)"
            echo "  ${DEV_PORT}  →  Vite dev server (--dev mode only)"
            echo ""
            exit 0
            ;;
    esac
done

# ── Stop ─────────────────────────────────────────────────────────────────────
if [ "$STOP" == "true" ]; then
    echo -e "${YELLOW}🛑 Stopping BTC Guardian services…${NC}"
    docker compose down
    docker compose --profile dev down 2>/dev/null || true
    echo -e "${GREEN}✅ All services stopped.${NC}"
    exit 0
fi

# ── Clean ─────────────────────────────────────────────────────────────────────
if [ "$CLEAN" == "true" ]; then
    echo -e "${YELLOW}🧹 Cleaning BTC Guardian Docker resources…${NC}"
    docker compose down 2>/dev/null || true
    docker compose --profile dev down 2>/dev/null || true
    docker rmi btc-guardian-frontend 2>/dev/null || true
    echo -e "${GREEN}✅ Cleanup done.${NC}"
    exit 0
fi

# ── Banner ────────────────────────────────────────────────────────────────────
echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║        ₿  BTC Guardian — Starknet Sepolia dApp       ║${NC}"
echo -e "${BLUE}║             BTCFi Yield Wizard with Auto-Defense      ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════╝${NC}"
echo ""

# ── Prerequisite checks ───────────────────────────────────────────────────────
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker not found. Install it: https://docs.docker.com/get-docker/${NC}"
    exit 1
fi
if ! docker compose version &> /dev/null; then
    echo -e "${RED}❌ Docker Compose v2 not found. Upgrade Docker Desktop or install the plugin.${NC}"
    exit 1
fi

# ── .env check and setup ──────────────────────────────────────────────────────
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        echo -e "${YELLOW}📝 .env not found — copying from .env.example…${NC}"
        cp .env.example .env
        echo -e "${GREEN}✅ .env created. Edit it with your ACCOUNT_ADDRESS + PRIVATE_KEY before running.${NC}"
    else
        echo -e "${RED}❌ No .env or .env.example found!${NC}"
        exit 1
    fi
fi

# Check whether frontend/.env (contract addresses) exists
if [ ! -f frontend/.env ]; then
    echo -e "${YELLOW}⚠️  frontend/.env not found (contract addresses missing).${NC}"
    echo -e "${YELLOW}   Run the Python deploy script first:${NC}"
    echo -e "   ${BLUE}source .venv/bin/activate && python scripts/deploy.py${NC}"
    echo ""
    echo -e "${YELLOW}   Continuing anyway — the UI will show 0x0 addresses until deployed.${NC}"
    echo ""
fi

# ── Teardown before rebuild ───────────────────────────────────────────────────
echo -e "${YELLOW}🧹 Stopping old containers…${NC}"
docker compose down 2>/dev/null || true
docker compose --profile dev down 2>/dev/null || true

if [ "$REBUILD" != "" ]; then
    echo -e "${YELLOW}🗑️  Removing old image for clean rebuild…${NC}"
    docker rmi btc-guardian-frontend 2>/dev/null || true
fi
echo ""

# ── Dev mode: Vite HMR container (uses docker compose profile) ───────────────
if [ "$DEV_MODE" == "true" ]; then
    echo -e "${BLUE}🛠️  Starting Vite dev server (port ${DEV_PORT})…${NC}"
    docker compose --profile dev up -d $REBUILD frontend-dev

    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}✅ BTC Guardian — Dev Mode Running!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "${BLUE}🌐 Access:${NC}"
    echo -e "   ${GREEN}Frontend (hot-reload):${NC}  http://localhost:${DEV_PORT}"
    echo -e "   ${GREEN}Remote (miniPC):${NC}        http://192.168.16.205:${DEV_PORT}"
    echo ""
    echo -e "${YELLOW}📝 View logs:${NC} docker compose --profile dev logs -f frontend-dev"
    echo -e "${YELLOW}🛑 Stop:${NC}      ./start.sh --stop"
    echo ""
    exit 0
fi

# ── Production mode: nginx serving built React bundle ────────────────────────
echo -e "${BLUE}📦 Building & starting frontend (production)…${NC}"
echo -e "${BLUE}   This builds the React app and bakes VITE_* env vars into the JS bundle.${NC}"
echo ""

# Source frontend/.env so VITE_ vars are available as build-args
if [ -f frontend/.env ]; then
    set -o allexport
    source frontend/.env
    set +o allexport
fi

docker compose up -d $REBUILD frontend

# ── Health check ─────────────────────────────────────────────────────────────
echo ""
echo -e "${YELLOW}⏳ Waiting for frontend to be ready…${NC}"
MAX_RETRIES=30
RETRY_COUNT=0
until curl -sf "http://localhost:${FRONTEND_PORT}/health" > /dev/null 2>&1; do
    RETRY_COUNT=$((RETRY_COUNT + 1))
    if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
        echo -e "${YELLOW}⚠️  Health check timed out — container may still be starting.${NC}"
        break
    fi
    echo -e "   ${YELLOW}Not ready (attempt ${RETRY_COUNT}/${MAX_RETRIES})…${NC}"
    sleep 2
done

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ BTC Guardian is Live!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${BLUE}📋 Container status:${NC}"
docker compose ps
echo ""
echo -e "${BLUE}🌐 Access:${NC}"
echo -e "   ${GREEN}Frontend (local):${NC}   http://localhost:${FRONTEND_PORT}"
echo -e "   ${GREEN}Frontend (miniPC):${NC}  http://192.168.16.205:${FRONTEND_PORT}"
echo ""
echo -e "${BLUE}📡 Port map:${NC}"
echo -e "   ${FRONTEND_PORT}  →  nginx (React production build)"
echo -e "   ${DEV_PORT}  →  Vite dev server  (${YELLOW}./start.sh --dev${NC} only)"
echo ""
echo -e "${YELLOW}📝 View logs:${NC}  docker compose logs -f frontend"
echo -e "${YELLOW}🔄 Rebuild:${NC}   ./start.sh --rebuild"
echo -e "${YELLOW}🛑 Stop:${NC}      ./start.sh --stop"
echo ""

# ── Deployment reminder ───────────────────────────────────────────────────────
if grep -q "VITE_GUARDIAN_VAULT_ADDRESS=0x0" frontend/.env 2>/dev/null || [ ! -f frontend/.env ]; then
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${YELLOW}⚠️  Contracts not yet deployed to Starknet Sepolia.${NC}"
    echo -e "${YELLOW}   To deploy:${NC}"
    echo -e "   ${BLUE}ssh minipc@192.168.16.205${NC}"
    echo -e "   ${BLUE}cd btcguardian${NC}"
    echo -e "   ${BLUE}source .venv/bin/activate${NC}"
    echo -e "   ${BLUE}python scripts/deploy.py${NC}"
    echo -e "   ${BLUE}./start.sh --rebuild   # rebuild frontend with new addresses${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
fi
