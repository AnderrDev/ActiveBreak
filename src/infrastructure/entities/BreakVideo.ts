import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { ActiveBreak } from "./ActiveBreak.js";

// Reference to a demonstration video stored in the bucket (the file is never stored in the database)
@Entity("break_videos")
// At most one active video per break
@Index("UQ_break_videos_active_break", ["break_id"], { unique: true, where: "active = true" })
export class BreakVideo {
    @PrimaryGeneratedColumn()
    id!: number;

    // RELATION: many videos (only one active) belong to one break
    @ManyToOne(() => ActiveBreak, { nullable: false, onDelete: "RESTRICT" })
    @JoinColumn({ name: "break_id" })
    activeBreak!: ActiveBreak;

    @Column({ type: "int" })
    break_id!: number;

    @Column({ type: "varchar", length: 255, unique: true })
    object_key!: string;

    @Column({ type: "varchar", length: 30 })
    mime_type!: "video/mp4" | "video/webm";

    // PostgreSQL BIGINT arrives as a string: it is converted to number (the maximum is 50 MB)
    @Column({ type: "bigint", transformer: { to: (value: number) => value, from: (value: string) => Number(value) } })
    size_bytes!: number;

    @Column({ type: "boolean", default: true })
    active!: boolean;

    @CreateDateColumn({ type: "timestamp" })
    created_at!: Date;
}
