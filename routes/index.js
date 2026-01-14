var express = require('express');
var multiparty = require('multiparty');
var xls = require('node-xlsx');
var jwt = require('jsonwebtoken');
var { Op } = require('sequelize');
// var { xxx } = require("../model/db")
var router = express.Router();
var svg = require('svg-captcha');
// 中间件
const auth = require('../middleware/auth')



// 支付宝沙箱支付配置

const fs = require('fs');
const { token } = require('morgan');
const AlipaySdk = require('alipay-sdk').default;
const AlipayFormData = require('alipay-sdk/lib/form').default;
// 1️⃣ 修改配置文件路径（根据你的实际文件位置）
const config = {
   appId: '9021000159607434', // 你的沙箱APP_ID
   privateKeyPath: './config/private-key.pem', // 应用私钥文件路径
   alipayPublicKeyPath: './config/alipay-public-key.pem', // 支付宝公钥文件路径
   returnUrl: 'http://localhost:80/', // 前端同步回调地址
   notifyUrl: 'http://localhost:3000/', // 后端异步回调地址
};
// 2️⃣ 读取密钥文件
const privateKey = fs.readFileSync(config.privateKeyPath, 'ascii');
const alipayPublicKey = fs.readFileSync(config.alipayPublicKeyPath, 'ascii');
// 3️⃣ 初始化AlipaySdk
const alipaySdk = new AlipaySdk({
   appId: config.appId,
   privateKey: privateKey,
   alipayPublicKey: alipayPublicKey,
   gateway: 'https://openapi-sandbox.dl.alipaydev.com/gateway.do', // 🎯 沙箱环境
   // gateway: 'https://openapi.alipay.com/gateway.do', // 🚀 生产环境
   signType: 'RSA2',
   charset: 'utf-8',
   version: '1.0',
});
// 4️⃣ 生成支付链接函数
async function getAlipayPayUrl(orderId, amount, subject, description = '') {
   const formData = new AlipayFormData();
   formData.setMethod('get');

   // 添加回调地址
   formData.addField('returnUrl', config.returnUrl);
   formData.addField('notifyUrl', config.notifyUrl);

   // 业务参数
   formData.addField('bizContent', {
      outTradeNo: orderId, // 商户订单号，确保唯一
      productCode: 'FAST_INSTANT_TRADE_PAY',
      totalAmount: parseFloat(amount).toFixed(2), // 🎯 确保两位小数
      subject: subject,
      body: description || subject,
      timeout_express: '30m', // 超时时间30分钟
   });

   try {
      const result = await alipaySdk.exec(
         'alipay.trade.page.pay',
         {},
         { formData: formData }
      );
      return result;
   } catch (error) {
      console.error('支付宝SDK执行错误:', error);
      throw new Error(`生成支付链接失败: ${error.message}`);
   }
}
// 5️⃣ 路由处理（Express示例）
router.post('/node/create', async (req, res) => {
   try {
      const { orderId, amount, subject, description } = req.body;
      // const userId = req.user.id; // 🎯 假设已通过中间件验证用户

      // 🎯 参数验证
      if (!orderId || !amount || !subject) {
         return res.status(400).json({
            code: 400,
            message: '缺少必要参数: orderId, amount, subject',
         });
      }

      // 🎯 金额验证
      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum <= 0) {
         return res.status(400).json({
            code: 400,
            message: '金额必须为大于0的数字',
         });
      }

      // 🎯 生成商户订单号（防重复）
      const outTradeNo = `${orderId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // 🎯 生成支付链接
      const payUrl = await getAlipayPayUrl(
         outTradeNo, // 使用生成的商户订单号
         amount.toString(),
         subject,
         description
      );

      // 🎯 返回支付链接
      res.json({
         code: 200,
         data: {
            payUrl,
            orderId: outTradeNo,
            expiresIn: 1800, // 30分钟有效期
         },
         message: 'success',
      });

   } catch (error) {
      console.error('创建支付订单失败:', error);
      res.status(500).json({
         code: 500,
         message: '服务器内部错误',
         // 🎯 生产环境建议不返回详细错误
         // error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
   }
});

// 刷新token
router.post('/node/refreshToken', (req, res) => {
   const { refreshToken } = req.body

   try {
      const payload = jwt.verify(refreshToken, 'refreshtoken-secret')
      const newToken = jwt.sign(
         { mobile: payload.mobile },
         'token-secret',
         { expiresIn: '5h' }
      )

      res.json({
         code: 200,
         token: newToken
      })
   } catch {
      res.status(401).json({ message: 'refreshToken 失效' })
   }
})


// 短信验证
router.post('/node/sendSms', async (req, res) => {
   const { mobile } = req.body;
   if (!mobile && !mobile.match(/^1[3456789]\d{9}$/)) {
      return res.json({
         code: 400,
         message: '缺少必要参数: mobile',
      })
   } else {
      let code = '';
      let token = ''
      let refreshToken = '';
      async function diaoyong() {
         // 生成随机验证码
         code = Math.floor(100000 + Math.random() * 900000);
         token = jwt.sign({
            mobile,
            code
         }, 'token-secret', {
            expiresIn: '5h'
         });
         refreshToken = jwt.sign({
            mobile,
            code
         }, 'refreshtoken-secret', {
            expiresIn: '7d'
         });
         // Node.js 18+ 自带 fetch；老版本需安装 node-fetch
         // const fetch = globalThis.fetch || (await import('node-fetch')).default;
         // const url = "https://push.spug.cc/send/bQ2AomqkzvrRK3da";
         // const body = {
         //    name: "推送助手",
         //    code: `${code}`,
         //    targets: `${mobile}`
         // };
         // const res = await fetch(url, {
         //    method: "POST",
         //    body: JSON.stringify(body)
         // });

         // // 打印发送到推送者助手返回的响应结果
         // console.log(await res.text());
      }
      await diaoyong();
      return res.json({
         code: 200,
         message: '请求成功',
         data: {
            account: "用户100",
            avatar: "http://yjy-teach-oss.oss-cn-beijing.aliyuncs.com/consult/production/20230818/6931857085501440.png",
            mobile,
            refreshToken,
            token,
            code
         }
      })
   }

});

/* 登录 */
router.post('/login', async function (req, res, next) {

});

/* 图片验证码 */
router.post('/svg', async function (req, res, next) {
   let svgs = svg.create({
      background: '#abcdef',
      color: '#123abc',
      noise: 3,
      ignoreChars: '0oil1IFf',
   })
   res.send({
      svgs
   })
});


/* 验证token是否过期 */
router.post('/node/userInfo',auth, async function (req, res, next) {

   res.json({
      data: {
         code: 200,
         mobile: req.user.mobile
      }
   })
});
/* 删除-单个 */
router.post('/delOne', async function (req, res, next) {

});
/* 修改 */
router.post('/edit', async function (req, res, next) {

});
/* 查询 */
router.post('/list', async function (req, res, next) {

});
/* 上传 */
router.post('/upload', async function (req, res, next) {

});

module.exports = router;
