import express from 'express';
import cors from 'cors';
import { initDatabase } from './database.js';
import routes from './routes.js';

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

app.use('/api', routes);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: '游乐园智能调度管理系统 API 运行正常', timestamp: new Date().toISOString() });
});

async function startServer() {
  try {
    await initDatabase();
    console.log('✅ 数据库初始化成功');
    
    app.listen(PORT, () => {
      console.log(`🚀 服务器已启动: http://localhost:${PORT}`);
      console.log(`📊 API 健康检查: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

startServer();

export default app;
