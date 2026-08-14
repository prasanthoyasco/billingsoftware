import { sequelize } from "./src/shared/db/index.js";
import User from "./src/domains/user/models/user.model.js";
import Role from "./src/domains/user/models/role.model.js";
import bcrypt from "bcrypt";
import crypto from "crypto";

// Load associations
import "./src/domains/user/models/associations.js";

async function createStaffUsers() {
    try {
        console.log("Connecting to the database...");
        await sequelize.authenticate();
        console.log("Database connected successfully.");

        // 1. Ensure "waiter" role exists
        let waiterRole = await Role.findOne({ where: { role_name: "waiter" } });
        if (!waiterRole) {
            console.log("Creating 'waiter' role...");
            waiterRole = await Role.create({
                id: crypto.randomUUID(),
                role_name: "waiter",
                description: "Waitstaff portal access",
                is_active: 1
            });
            console.log("'waiter' role created.");
        } else {
            console.log("'waiter' role already exists.");
        }

        // 2. Ensure "kitchen" role exists
        let kitchenRole = await Role.findOne({ where: { role_name: "kitchen" } });
        if (!kitchenRole) {
            console.log("Creating 'kitchen' role...");
            kitchenRole = await Role.create({
                id: crypto.randomUUID(),
                role_name: "kitchen",
                description: "Kitchen display system access",
                is_active: 1
            });
            console.log("'kitchen' role created.");
        } else {
            console.log("'kitchen' role already exists.");
        }

        // 3. Create or update Waiter user
        const waiterEmail = "waiter@example.com";
        const waiterPin = "4321";
        const hashedWaiterPin = await bcrypt.hash(waiterPin, 10);
        let waiterUser = await User.findOne({ where: { email: waiterEmail } });

        if (waiterUser) {
            console.log(`User ${waiterEmail} already exists. Updating PIN and role...`);
            await waiterUser.update({
                password: hashedWaiterPin,
                role_id: waiterRole.id,
                is_active: true
            });
            console.log("Waiter user updated.");
        } else {
            console.log(`Creating new Waiter user (${waiterEmail})...`);
            waiterUser = await User.create({
                id: crypto.randomUUID(),
                username: "Waiter Staff",
                email: waiterEmail,
                password: hashedWaiterPin,
                phone: "9876543211",
                role_id: waiterRole.id,
                is_active: true
            });
            console.log("Waiter user created.");
        }

        // 4. Create or update Kitchen user
        const kitchenEmail = "kitchen@example.com";
        const kitchenPin = "8765";
        const hashedKitchenPin = await bcrypt.hash(kitchenPin, 10);
        let kitchenUser = await User.findOne({ where: { email: kitchenEmail } });

        if (kitchenUser) {
            console.log(`User ${kitchenEmail} already exists. Updating PIN and role...`);
            await kitchenUser.update({
                password: hashedKitchenPin,
                role_id: kitchenRole.id,
                is_active: true
            });
            console.log("Kitchen user updated.");
        } else {
            console.log(`Creating new Kitchen user (${kitchenEmail})...`);
            kitchenUser = await User.create({
                id: crypto.randomUUID(),
                username: "Kitchen Staff",
                email: kitchenEmail,
                password: hashedKitchenPin,
                phone: "9876543212",
                role_id: kitchenRole.id,
                is_active: true
            });
            console.log("Kitchen user created.");
        }

        console.log("\n✅ Staff Credentials Configured:");
        console.log("========================================");
        console.log("🤵 WAITER LOGIN:");
        console.log(`  Role:      ${waiterRole.role_name}`);
        console.log(`  Username:  ${waiterUser.username}`);
        console.log(`  Email:     ${waiterUser.email}`);
        console.log(`  PIN:       ${waiterPin}`);
        console.log("----------------------------------------");
        console.log("🍳 KITCHEN/KDS LOGIN:");
        console.log(`  Role:      ${kitchenRole.role_name}`);
        console.log(`  Username:  ${kitchenUser.username}`);
        console.log(`  Email:     ${kitchenUser.email}`);
        console.log(`  PIN:       ${kitchenPin}`);
        console.log("========================================\n");

        process.exit(0);
    } catch (error) {
        console.error("Error setting up staff users:");
        console.error(error);
        process.exit(1);
    }
}

createStaffUsers();
