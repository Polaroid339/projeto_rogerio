# app.py
from flask import Flask, request, jsonify, render_template
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)

# Configurações de Banco de Dados e JWT
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///banco_universidade.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = 'chave-secreta-volatil-app'

db = SQLAlchemy(app)
jwt = JWTManager(app)


# --- Modelos ---
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    tasks = db.relationship('Task', backref='owner', lazy=True)


class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    date = db.Column(db.String(20), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)


# Inicializa banco
with app.app_context():
    db.create_all()


# --- Rotas ---
@app.route('/')
def index():
    return render_template('index.html')


@app.route('/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    if User.query.filter_by(email=data['email']).first():
        return jsonify({'msg': 'Email já cadastrado'}), 400

    hashed_pw = generate_password_hash(data['password'])
    new_user = User(name=data['name'], email=data['email'], password=hashed_pw)
    db.session.add(new_user)
    db.session.commit()
    return jsonify({'msg': 'Usuário criado com sucesso'}), 201


@app.route('/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(email=data['email']).first()

    if user and check_password_hash(user.password, data['password']):
        token = create_access_token(identity={'id': user.id, 'name': user.name, 'email': user.email})
        return jsonify({'token': token, 'user': {'name': user.name, 'email': user.email}}), 200
    return jsonify({'msg': 'Credenciais inválidas'}), 401


@app.route('/auth/delete_account', methods=['DELETE'])
@jwt_required()
def delete_account():
    uid = get_jwt_identity()['id']
    user = User.query.get(uid)
    Task.query.filter_by(user_id=uid).delete()
    db.session.delete(user)
    db.session.commit()
    return jsonify({'msg': 'Conta excluída'}), 200


@app.route('/api/tasks', methods=['GET', 'POST'])
@jwt_required()
def handle_tasks():
    current_user = get_jwt_identity()

    if request.method == 'POST':
        data = request.get_json()
        new_task = Task(title=data['title'], date=data['date'], user_id=current_user['id'])
        db.session.add(new_task)
        db.session.commit()
        return jsonify({'msg': 'Adicionada', 'id': new_task.id}), 201

    else:
        tasks = Task.query.filter_by(user_id=current_user['id']).all()
        output = [{'id': t.id, 'title': t.title, 'date': t.date} for t in tasks]
        return jsonify(output), 200


@app.route('/api/tasks/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_task(id):
    current_user = get_jwt_identity()
    Task.query.filter_by(id=id, user_id=current_user['id']).delete()
    db.session.commit()
    return jsonify({'msg': 'Deletada'}), 200


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)