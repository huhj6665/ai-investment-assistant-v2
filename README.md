# A股模拟投资靶场与交易复盘训练系统

## 1. 项目简介

A股模拟投资靶场与交易复盘训练系统是一个面向投资新手和投资学习者的模拟投资训练平台。

本项目的重点不是预测股票涨跌，也不是推荐用户买卖股票，而是通过“历史行情回放 + 虚拟账户 + 模拟交易 + 交易复盘”的方式，让用户在没有真实资金风险的环境中练习投资分析、仓位控制、交易计划制定和交易复盘。

系统适合用于投资入门学习、金融科技项目展示、课程设计和个人实践项目。

---

## 2. 重要声明

本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。

1. 所有交易均为虚拟模拟交易，不连接真实证券账户，不进行真实下单。
2. 系统不提供明确买入、卖出建议，不承诺收益，不预测“必涨”“必跌”。
3. AI 只用于交易行为复盘、投资纪律分析、风险提示和训练建议，不参与投资决策。
4. 用户不应依据本系统内容进行真实投资操作。
5. 投资有风险，入市需谨慎。

---

## 3. 核心设计思路

本项目的核心机制可以概括为：

```text
真实/模拟历史行情数据 + 时间回放 + 虚拟账户 + 模拟交易 + 行为复盘
```

系统的基本训练流程如下：

1. 用户进入训练场景库；
2. 选择一个历史行情训练场景；
3. 系统进入历史行情回放模式；
4. 系统只展示当前训练日期及之前的数据，不展示未来行情；
5. 用户根据当前可见行情进行模拟买入、卖出或观望；
6. 用户点击“下一交易日”推进时间；
7. 系统根据历史行情计算账户资产、持仓盈亏、收益率和回撤；
8. 训练结束后生成复盘报告和行为偏差诊断。

---

## 4. 功能模块

### 4.1 仪表盘

展示训练账户概览、市场状态、训练进度和关键统计数据。

### 4.2 训练场景库

提供多个历史行情训练场景，用户可以选择不同股票、不同时间段和不同难度的训练任务。

### 4.3 历史行情回放

以日 K 线为基础进行行情回放。系统只展示当前训练日期及之前的数据，避免用户提前看到未来走势。

### 4.4 虚拟账户

系统提供虚拟资金账户，记录现金、持仓、市值、总资产、浮动盈亏等信息。

### 4.5 模拟交易

支持虚拟买入和卖出，包含基本交易规则：

- 买入数量必须是 100 股整数倍；
- 买入前需要填写交易理由；
- 不允许买入超过可用现金；
- 不允许卖出超过当前持仓；
- 支持 T+1 交易限制；
- 支持手续费和印花税模拟。

### 4.6 交易记录

记录每一次模拟买入、卖出操作，包括交易日期、股票、价格、数量、金额、手续费和交易理由。

### 4.7 交易复盘

训练结束后，系统根据交易记录生成复盘报告，包括收益率、最大回撤、交易次数、胜率、盈亏表现等指标。

### 4.8 行为偏差诊断

系统会根据用户交易行为识别常见投资行为偏差，例如追涨、杀跌、频繁交易、仓位过重、止损不及时等。

### 4.9 AI 复盘

如果配置了 DeepSeek API Key，系统可以生成 AI 复盘建议。  
如果未配置 API Key，系统会自动使用 Mock AI 结果，保证项目可以正常演示。

---

## 5. 技术栈

### 前端

- Next.js 14
- TypeScript
- Tailwind CSS
- Recharts
- Lucide React

### 后端

- FastAPI
- SQLAlchemy
- PyMySQL
- Pydantic
- AkShare
- DeepSeek API
- uvicorn

### 数据库

- MySQL

---

## 6. 目录结构

```text
a-stock-training-arena/
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── models/
│   ├── schemas/
│   ├── routers/
│   ├── services/
│   └── scripts/
│       └── init_db.py
├── frontend/
│   ├── package.json
│   ├── .env.example
│   ├── app/
│   ├── components/
│   └── lib/
├── README.md
├── .gitignore
├── LICENSE
└── docker-compose.yml
```

---

## 7. 本地运行端口规划

项目二建议使用以下端口，避免和项目一冲突：

| 服务 | 端口 | 地址 |
|---|---:|---|
| 后端 FastAPI | 8001 | http://localhost:8001 |
| 后端接口文档 | 8001 | http://localhost:8001/docs |
| 后端健康检查 | 8001 | http://localhost:8001/api/health |
| 前端 Next.js | 3001 | http://localhost:3001 |
| MySQL | 3306 | localhost:3306 |

---

## 8. 运行前准备

运行项目前，请确认已经安装：

1. Python 3.10+
2. Node.js 18+
3. MySQL 8.0+
4. Git
5. npm

建议先确认版本：

```cmd
python --version
node -v
npm -v
git --version
```

---

## 9. 创建 MySQL 数据库

项目二使用的数据库名为：

```text
a_stock_training_arena
```

在 MySQL 客户端、MySQL Workbench 或命令行中执行：

```sql
CREATE DATABASE IF NOT EXISTS a_stock_training_arena
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
```

注意：项目二数据库不要写成项目一的 `ai_investment_assistant`。

---

## 10. 后端环境变量配置

后端配置文件路径：

```text
backend/.env
```

如果没有 `.env` 文件，可以复制示例文件：

```cmd
copy .env.example .env
```

推荐配置如下：

```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=a_stock_training_arena

CORS_ORIGINS=http://localhost:3001,http://127.0.0.1:3001

DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat

APP_ENV=development
```

说明：

| 变量名 | 说明 |
|---|---|
| MYSQL_HOST | MySQL 主机，Windows 本地可使用 `localhost` |
| MYSQL_PORT | MySQL 端口，默认 `3306` |
| MYSQL_USER | MySQL 用户名 |
| MYSQL_PASSWORD | MySQL 密码 |
| MYSQL_DATABASE | 项目二数据库名，必须是 `a_stock_training_arena` |
| CORS_ORIGINS | 允许访问后端的前端地址 |
| DEEPSEEK_API_KEY | DeepSeek API Key，可留空 |
| DEEPSEEK_BASE_URL | DeepSeek API 地址 |
| DEEPSEEK_MODEL | DeepSeek 模型 |
| APP_ENV | 当前运行环境 |

如果不配置 `DEEPSEEK_API_KEY`，系统会自动使用 Mock AI 结果。

---

## 11. 前端环境变量配置

前端配置文件路径：

```text
frontend/.env.local
```

如果没有 `.env.local` 文件，可以复制示例文件：

```cmd
copy .env.example .env.local
```

推荐配置如下：

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001
```

这表示前端页面会请求运行在 8001 端口的后端服务。

---

## 12. 后端启动方式（Windows CMD）

打开第一个 CMD 终端，执行以下命令。

### 12.1 进入后端目录

```cmd
cd /d D:\codeproject\project2-stock-training-arenaackend
```

### 12.2 创建虚拟环境

```cmd
python -m venv venv
```

如果已经创建过 `venv`，可以跳过这一步。

### 12.3 激活虚拟环境

```cmd
venv\Scriptsctivate
```

激活成功后，命令行前面会出现：

```text
(venv)
```

### 12.4 安装依赖

```cmd
python -m pip install --upgrade pip setuptools wheel -i https://pypi.tuna.tsinghua.edu.cn/simple
python -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple --timeout 120 --retries 5
```

### 12.5 复制并编辑环境变量

```cmd
copy .env.example .env
notepad .env
```

请重点确认：

```env
MYSQL_HOST=localhost
MYSQL_PASSWORD=你的MySQL密码
MYSQL_DATABASE=a_stock_training_arena
CORS_ORIGINS=http://localhost:3001,http://127.0.0.1:3001
```

### 12.6 初始化数据库

```cmd
python scripts/init_db.py
```

初始化成功时，应看到类似：

```text
Database initialization COMPLETE!
```

该脚本会创建数据表，并写入股票、历史行情和训练场景等基础数据。

### 12.7 启动后端

```cmd
python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

启动成功时，应看到类似：

```text
Uvicorn running on http://0.0.0.0:8001
Application startup complete
```

这个终端不要关闭。

---

## 13. 前端启动方式（Windows CMD）

打开第二个 CMD 终端，执行以下命令。

### 13.1 进入前端目录

```cmd
cd /d D:\codeproject\project2-stock-training-arenarontend
```

### 13.2 安装依赖

```cmd
npm install --registry=https://registry.npmmirror.com
```

### 13.3 复制并检查前端环境变量

```cmd
copy .env.example .env.local
notepad .env.local
```

确认内容为：

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001
```

### 13.4 启动前端

如果 `package.json` 中已经配置：

```json
"dev": "next dev -p 3001"
```

则直接执行：

```cmd
npm run dev
```

如果没有固定端口，可以使用：

```cmd
npm run dev -- -p 3001
```

启动成功后，浏览器访问：

```text
http://localhost:3001
```

---

## 14. 启动验证清单

### 14.1 验证后端

浏览器访问：

```text
http://localhost:8001/api/health
```

预期返回 JSON，例如：

```json
{
  "status": "ok",
  "service": "a-stock-training-arena"
}
```

浏览器访问：

```text
http://localhost:8001/docs
```

预期能看到 FastAPI Swagger 文档。

### 14.2 验证前端

浏览器访问：

```text
http://localhost:3001
```

预期进入系统页面，不再显示“无法连接后端服务”。

### 14.3 验证核心功能

建议按以下顺序测试：

1. Dashboard 是否正常加载；
2. 训练场景库是否正常显示；
3. 点击“开始训练”是否能进入训练页；
4. K 线图和成交量图是否正常显示；
5. 点击“下一交易日”是否能推进日期；
6. 买入股票是否需要填写交易理由；
7. 买入后账户现金和持仓是否更新；
8. 卖出是否遵守 T+1 规则；
9. 交易记录是否保存；
10. 复盘报告是否能生成；
11. 行为偏差诊断是否能展示；
12. 未配置 DeepSeek API Key 时，AI 复盘是否能返回 Mock 结果。

---

## 15. 常见问题排查

### 15.1 前端显示“无法连接后端服务”

检查：

1. 后端是否已启动；
2. 是否能访问 `http://localhost:8001/api/health`；
3. `frontend/.env.local` 是否是：

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001
```

4. `backend/.env` 中的 `CORS_ORIGINS` 是否包含：

```env
http://localhost:3001
```

5. 修改环境变量后是否重启了前端和后端。

---

### 15.2 后端 8001 打不开

先看后端终端是否有红色报错。

常见原因：

1. `venv` 未激活；
2. 依赖未安装；
3. MySQL 服务没启动；
4. 数据库没有创建；
5. `.env` 中 MySQL 密码错误；
6. Python 文件存在语法错误；
7. 8001 端口被占用。

可以检查端口占用：

```cmd
netstat -ano | findstr 8001
```

如果需要结束占用进程：

```cmd
taskkill /PID 进程ID /F
```

---

### 15.3 `uvicorn` 不是内部或外部命令

建议使用：

```cmd
python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

不要直接使用：

```cmd
uvicorn main:app --port 8001 --reload
```

如果仍然报错，重新安装依赖：

```cmd
python -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple --timeout 120 --retries 5
```

---

### 15.4 MySQL 连接失败

检查：

1. MySQL 服务是否启动；
2. 数据库 `a_stock_training_arena` 是否已创建；
3. `.env` 中 `MYSQL_PASSWORD` 是否正确；
4. `MYSQL_HOST` 可以尝试使用 `localhost`；
5. 数据库名不要写成项目一的 `ai_investment_assistant`。

---

### 15.5 AkShare 安装失败

如果安装依赖时出现 AkShare 版本不存在，可以检查 `requirements.txt` 中的版本。

建议使用可安装版本，例如：

```text
akshare==1.18.64
```

或者使用兼容写法：

```text
akshare>=1.18.64
```

---

### 15.6 AI 复盘返回 Mock 结果

这是正常情况，通常表示：

1. 没有配置 `DEEPSEEK_API_KEY`；
2. DeepSeek API 调用失败；
3. 网络超时；
4. DeepSeek 服务暂时不可用。

Mock AI 用于保证项目在没有真实 API Key 的情况下仍能正常演示。

---

### 15.7 Python 语法错误

如果后端启动时报 `SyntaxError`，说明某个 Python 文件存在语法错误。

处理方式：

1. 根据终端提示定位文件和行号；
2. 修复对应代码；
3. 可以用下面命令检查单个文件语法：

```cmd
python -m py_compile services\deepseek_service.py
```

4. 修复后重新启动后端。

---

## 16. 上传 GitHub 前注意事项

上传 GitHub 前，请确认 `.gitignore` 已排除以下内容：

```text
.env
backend/.env
frontend/.env.local
venv/
backend/venv/
node_modules/
frontend/node_modules/
.next/
frontend/.next/
__pycache__/
*.pyc
.pytest_cache/
.mypy_cache/
```

不要上传：

1. 真实 DeepSeek API Key；
2. 真实 MySQL 密码；
3. `.env` 文件；
4. `venv` 虚拟环境；
5. `node_modules`；
6. `.next` 构建目录。

建议上传：

1. `README.md`
2. `.gitignore`
3. `LICENSE`
4. `backend/.env.example`
5. `backend/requirements.txt`
6. `frontend/.env.example`
7. `frontend/package.json`
8. `frontend/package-lock.json`
9. 前后端源码

如果 API Key 曾经暴露过，建议立即删除旧 Key 并重新生成。

---

## 17. 生产环境部署说明

本项目当前主要用于本地运行和课程/项目展示。若部署到服务器，需要修改以下配置。

### 后端 `.env`

```env
MYSQL_HOST=你的数据库主机
MYSQL_PORT=3306
MYSQL_USER=数据库用户名
MYSQL_PASSWORD=数据库密码
MYSQL_DATABASE=a_stock_training_arena

CORS_ORIGINS=https://你的前端域名

DEEPSEEK_API_KEY=你的DeepSeekKey
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

### 前端 `.env.local`

```env
NEXT_PUBLIC_API_BASE_URL=https://你的后端API域名
```

### 前端构建

```cmd
cd frontend
npm run build
npm run start
```

### 后端生产启动示例

```bash
cd backend
python -m gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8001
```

---

## 18. License

MIT License，详见 `LICENSE` 文件。
