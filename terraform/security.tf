# Security Group for Aurora PostgreSQL Cluster
resource "aws_security_group" "aurora" {
  name        = "${var.project_name}-${var.environment}-aurora-sg"
  description = "Security group for Aurora PostgreSQL cluster"
  vpc_id      = aws_vpc.main.id

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-aurora-sg"
  })
}

# Security Group for Lambda Functions
resource "aws_security_group" "lambda" {
  name        = "${var.project_name}-${var.environment}-lambda-sg"
  description = "Security group for Lambda functions accessing Aurora"
  vpc_id      = aws_vpc.main.id

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-lambda-sg"
  })
}

# Aurora SG - Allow PostgreSQL ingress from VPC CIDR
resource "aws_vpc_security_group_ingress_rule" "aurora_vpc" {
  security_group_id = aws_security_group.aurora.id
  description       = "Allow PostgreSQL access from VPC CIDR"
  cidr_ipv4         = var.vpc_cidr
  from_port         = 5432
  to_port           = 5432
  ip_protocol       = "tcp"

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-aurora-vpc-ingress"
  })
}

# Aurora SG - Allow PostgreSQL ingress from Lambda SG
resource "aws_vpc_security_group_ingress_rule" "aurora_lambda" {
  security_group_id            = aws_security_group.aurora.id
  description                  = "Allow PostgreSQL access from Lambda functions"
  referenced_security_group_id = aws_security_group.lambda.id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-aurora-lambda-ingress"
  })
}

# Lambda SG - Allow all egress
resource "aws_vpc_security_group_egress_rule" "lambda_all" {
  security_group_id = aws_security_group.lambda.id
  description       = "Allow all outbound traffic"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"

  tags = merge(local.common_tags, {
    Name = "${var.project_name}-${var.environment}-lambda-egress"
  })
}
