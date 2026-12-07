"""Store voice feedback without altering existing application tables."""

from alembic import op
import sqlalchemy as sa

revision = "0003_voice_answer_feedback"
down_revision = "0002_learning_recommendations"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "voice_answer_feedback",
        sa.Column("answer_id", sa.Integer(), sa.ForeignKey("answers.id"), primary_key=True),
        sa.Column("language", sa.String(5), nullable=False),
        sa.Column("accuracy", sa.Text(), nullable=False),
        sa.Column("completeness", sa.Text(), nullable=False),
        sa.Column("fluency", sa.Float(), nullable=True),
    )


def downgrade():
    raise NotImplementedError("Voice feedback cannot be deleted by downgrade.")
