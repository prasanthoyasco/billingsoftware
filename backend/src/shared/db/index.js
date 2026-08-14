import { Sequelize } from "sequelize";
import { env } from "../config/env.js";

const sequelize = new Sequelize(env.databaseUrl, {
  dialect: "mysql",
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
  dialectOptions: {
    connectTimeout: 30000,
  },
  logging: false,
});

export { sequelize };




// import { Sequelize } from "sequelize";

// const sequelize = new Sequelize("hms", "ramya", "ramya", {
//   host: "192.168.1.150",
//   port: 3306,
//   dialect: "mysql",
// });

// sequelize
//   .authenticate()
//   .then(() => console.log("Database is Connected"))
//   .catch((err) => console.error(`Database connection error: ${err}`));


// export { sequelize };




