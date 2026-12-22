import './User.css';

function User({ name, avatarUrl }) {
    return (
        <div className="user-profile">
            <img src={avatarUrl} alt={name} className="user-profile_avatar" />
            <div className="user-profile_name" data-testid="user-card-name">
                {name}
            </div>
        </div>
    );
}