"""Persist learning recommendations and generation cooldowns."""

from alembic import op
import sqlalchemy as sa

revision = "0002_learning_recommendations"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "learning_recommendations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("interview_id", sa.Integer(), sa.ForeignKey("interviews.id"), nullable=False),
        sa.Column("language", sa.String(2), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("content", sa.JSON(), nullable=True),
        sa.Column("retry_after", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("interview_id", "language"),
    )
    op.create_table(
        "learning_generation_quotas",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("next_allowed_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    raise NotImplementedError("Learning recommendations cannot be deleted by downgrade.")
