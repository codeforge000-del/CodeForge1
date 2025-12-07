# ZenixAI Backend Server

## 如何启动服务器

### 方法1：使用启动脚本（推荐）
1. 双击运行 `start.bat` 文件
2. 等待依赖安装完成
3. 服务器将在 http://localhost:5000 启动

### 方法2：手动启动
1. 打开命令提示符或终端
2. 导航到后端目录：`cd backend`
3. 安装依赖：`npm install`
4. 启动服务器：`npm run dev`

## API端点

服务器提供以下API端点：

- `/api/social/chats` - 获取用户的聊天列表
- `/api/social/chats/direct` - 创建直接消息聊天
- `/api/social/chats/group` - 创建群组聊天
- `/api/social/chats/:chatId/messages` - 发送消息
- `/api/social/users/search` - 搜索用户
- `/api/social/groups/search` - 搜索群组
- `/api/social/users/:id` - 获取用户详情
- `/api/social/users/block` - 屏蔽/取消屏蔽用户
- `/api/social/friends/request` - 发送好友请求
- `/api/social/friends/accept` - 接受好友请求
- `/api/social/friends/remove` - 删除好友

## 故障排除

如果遇到"连接被拒绝"错误：
1. 确保后端服务器正在运行
2. 检查端口5000是否被其他程序占用
3. 确认防火墙没有阻止连接
