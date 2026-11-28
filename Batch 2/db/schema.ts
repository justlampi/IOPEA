import {sqliteTable,text,integer,index,primaryKey} from "drizzle-orm/sqlite-core";
export const entries=sqliteTable("entries",{owner:text("owner").notNull(),id:text("id").notNull(),data:text("data").notNull(),updatedAt:text("updated_at").notNull(),version:integer("version").notNull().default(1)},t=>[primaryKey({columns:[t.owner,t.id]}),index("idx_entries_owner_updated").on(t.owner,t.updatedAt)]);
export const lists=sqliteTable("lists",{owner:text("owner").notNull(),id:text("id").notNull(),data:text("data").notNull()},t=>[primaryKey({columns:[t.owner,t.id]})]);
export const preferences=sqliteTable("preferences",{owner:text("owner").primaryKey(),data:text("data").notNull()});
