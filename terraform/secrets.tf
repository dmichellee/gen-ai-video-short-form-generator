# Random password for the database master user
resource "random_password" "db_master" {
  length  = 32
  special = true
  # Exclude characters that can cause issues in connection strings
  override_special = "!#$%^&*()-_=+[]{}|:,.<>?"
}

# Secrets Manager secret for database credentials
resource "aws_secretsmanager_secret" "db_credentials" {
  name        = "${var.project_name}-${var.environment}-db-credentials"
  description = "Database connection credentials for Aurora PostgreSQL"

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-db-credentials"
  })
}

# Store the credentials as a JSON string
resource "aws_secretsmanager_secret_version" "db_credentials" {
  secret_id = aws_secretsmanager_secret.db_credentials.id
  secret_string = jsonencode({
    host     = aws_rds_cluster.aurora.endpoint
    port     = aws_rds_cluster.aurora.port
    dbname   = var.db_name
    username = var.db_master_username
    password = random_password.db_master.result
  })
}
