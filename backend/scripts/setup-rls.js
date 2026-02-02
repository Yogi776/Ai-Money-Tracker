"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function setupRLS() {
    console.log('🔒 Setting up Row Level Security policies...');
    try {
        // Call the setup_rls_policies function defined in init.sql
        await prisma.$executeRawUnsafe('SELECT setup_rls_policies()');
        console.log('✅ RLS policies applied successfully');
    }
    catch (error) {
        console.error('❌ Failed to setup RLS:', error);
        throw error;
    }
}
setupRLS()
    .catch((e) => {
    console.error('Setup failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=setup-rls.js.map