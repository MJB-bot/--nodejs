// let {Sequelize , DataTypes} = require("sequelize")

// //创建连接对象
// let se = new Sequelize("db2504","root","root",{
//     host:"localhost",
//     dialect : "mysql",
//     logging : false
// })

// //定义模型
// let xxx = se.define("xxx" , {
//     name : DataTypes.STRING
// },{
//     tableName : "xxx",
//     timestamps : false
// })

// //关联模型（根据情况而定）

// /*
// 主表模型.hasMany(从表模型,{
//     foreignKey : "外键名称",
//     as : "从表名"
// })

// 从表模型.belongsTo(主表模型,{
//     foreignKey : "外键名称",
//     as : "主表名"
// })
// */

// //同步模型
// se.sync({alter:true}).then(()=>{
//     console.log("ok");
// }).catch(err=>{
//     console.log(err);
// })
// //暴露模型
// module.exports = {
//     xxx
// }