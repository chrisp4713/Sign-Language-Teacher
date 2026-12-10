"""initial tables

Revision ID: 0001
Revises:
"""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _id():
    return sa.Column("id", sa.Integer(), primary_key=True)


def _created_at():
    return sa.Column("created_at", sa.DateTime(timezone=True), nullable=False)


def _fk(name, target, ondelete, nullable=False):
    return sa.Column(name, sa.Integer(), sa.ForeignKey(target, ondelete=ondelete), nullable=nullable)


def upgrade():
    op.create_table("users", _id(), sa.Column("username", sa.String(32), nullable=False), _created_at())
    op.create_index("ix_users_username", "users", ["username"], unique=True)

    op.create_table(
        "lessons",
        _id(),
        sa.Column("slug", sa.String(64), nullable=False),
        sa.Column("title", sa.String(128), nullable=False),
        sa.Column("description", sa.String(512), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
    )
    op.create_index("ix_lessons_slug", "lessons", ["slug"], unique=True)

    op.create_table(
        "lesson_signs",
        _id(),
        _fk("lesson_id", "lessons.id", "CASCADE"),
        sa.Column("sign", sa.String(32), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.UniqueConstraint("lesson_id", "sign"),
    )

    op.create_table(
        "attempts",
        _id(),
        _fk("user_id", "users.id", "CASCADE"),
        _fk("lesson_id", "lessons.id", "SET NULL", nullable=True),
        sa.Column("sign", sa.String(32), nullable=False),
        sa.Column("correct", sa.Boolean(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("mode", sa.String(8), nullable=False),
        _created_at(),
    )
    op.create_index("ix_attempts_user_id", "attempts", ["user_id"])
    op.create_index("ix_attempts_user_sign", "attempts", ["user_id", "sign"])

    op.create_table(
        "quiz_results",
        _id(),
        _fk("user_id", "users.id", "CASCADE"),
        _fk("lesson_id", "lessons.id", "CASCADE"),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        _created_at(),
    )
    op.create_index("ix_quiz_results_user_id", "quiz_results", ["user_id"])


def downgrade():
    for table in ("quiz_results", "attempts", "lesson_signs", "lessons", "users"):
        op.drop_table(table)
