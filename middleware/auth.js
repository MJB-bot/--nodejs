var jwt = require('jsonwebtoken')

module.exports = function auth(req, res, next) {
    // ① 从请求头拿 token
    const authHeader = req.headers.authorization

    if (!authHeader) {
        return res.status(401).json({
            code: 401,
            message: '未携带 token'
        })
    }

    // ② 去掉 Bearer
    const token = authHeader.replace('Bearer ', '')

    try {
        // ③ 校验 token
        const payload = jwt.verify(token, 'token-secret')

        // ④ 把用户信息挂到 req 上
        req.user = payload

        next() // ✅ 放行
    } catch (err) {
        return res.status(401).json({
            code: 401,
            message: 'token 已失效'
        })
    }
}
